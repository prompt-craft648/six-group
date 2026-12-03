import { defineStore } from 'pinia';
import WishApi, { clearWishToken, getWishToken, setWishToken } from '@/sheep/api/wish';

const defaultMyStatus = () => ({
  isJoined: false,
  canQuit: false,
  joinedTime: null,
});

const wish = defineStore('wish', {
  state: () => ({
    token: getWishToken(),
    tokenExpireAt: 0,
    hasProfile: false,
    profile: {
      realName: '',
      dormOrStudentNo: '',
    },
    detail: null,
    members: [],
    memberTotal: 0,
    myStatus: defaultMyStatus(),
    shareInfo: null,
    notFound: false,
  }),

  getters: {
    isCollecting: (state) => Number(state.detail?.status) === 1,
  },

  actions: {
    /** 保存心愿访问令牌及过期时间 */
    setToken(token, expire = 7200) {
      this.token = token || '';
      this.tokenExpireAt = token ? Date.now() + Number(expire || 7200) * 1000 : 0;
      setWishToken(this.token);
    },

    /** 清理心愿访问令牌 */
    clearToken() {
      this.token = '';
      this.tokenExpireAt = 0;
      clearWishToken();
    },

    /** 入口静默鉴权（多端条件编译） */
    async ensureAuth(queryToken = '') {
      if (queryToken) {
        this.setToken(queryToken, 7200);
        return true;
      }

      const cachedToken = this.token || getWishToken();
      const isExpired = this.tokenExpireAt > 0 && Date.now() >= this.tokenExpireAt;
      if (cachedToken && !isExpired) {
        if (!this.token) {
          this.token = cachedToken;
        }
        return true;
      }

      if (isExpired) {
        this.clearToken();
      }

      // #ifdef MP-WEIXIN
      try {
        const loginRes = await new Promise((resolve, reject) => {
          uni.login({
            provider: 'weixin',
            success: resolve,
            fail: reject,
          });
        });
        if (loginRes?.code) {
          const res = await WishApi.wxLogin(loginRes.code);
          if (res?.code === 0 && res?.data?.token) {
            this.setToken(res.data.token, res.data.expire || 7200);
            this.hasProfile = Boolean(res.data.hasProfile);
            return true;
          }
        }
      } catch (err) {
        console.warn('微信静默登录失败:', err);
      }
      return false;
      // #endif

      // #ifndef MP-WEIXIN
      const fallbackToken = getWishToken();
      if (fallbackToken) {
        this.token = fallbackToken;
        return true;
      }
      return false;
      // #endif
    },

    /** 统一请求包装：遇到 4003 令牌失效自动重新鉴权并重试一次 */
    async withAuthRetry(requestFn) {
      let res = await requestFn();
      if (res && res.code === 4003) {
        this.clearToken();
        // #ifdef MP-WEIXIN
        const authed = await this.ensureAuth();
        if (authed) {
          res = await requestFn();
          return res;
        }
        // #endif
        uni.showToast({
          title: '登录状态已失效，请重新进入',
          icon: 'none',
        });
      }
      return res;
    },

    /** 预加载用户身份信息 */
    async fetchProfile() {
      const res = await this.withAuthRetry(() => WishApi.getProfile());
      if (res?.code === 0 && res?.data) {
        this.profile = {
          realName: res.data.realName || '',
          dormOrStudentNo: res.data.dormOrStudentNo || '',
        };
        this.hasProfile = Boolean(this.profile.realName || this.profile.dormOrStudentNo);
      }
      return res;
    },

    /** 获取心愿活动详情 */
    async fetchDetail(wishId) {
      this.notFound = false;
      const res = await this.withAuthRetry(() => WishApi.getDetail(wishId));
      if (res?.code === 4004) {
        this.detail = null;
        this.notFound = true;
        return res;
      }
      if (res?.code === 0 && res?.data) {
        this.detail = res.data;
        this.notFound = false;
      }
      return res;
    },

    /** 获取参与成员列表（首页预览缓存前 12 条及总数） */
    async fetchMembers(wishId, page = 1, limit = 12) {
      const res = await this.withAuthRetry(() => WishApi.getMembers(wishId, { page, limit }));
      if (res?.code === 0 && res?.data && page === 1) {
        this.members = Array.isArray(res.data.list) ? res.data.list : [];
        this.memberTotal = Number(res.data.total ?? this.members.length);
      }
      return res;
    },

    /** 获取当前用户参与状态 */
    async fetchMyStatus(wishId) {
      const res = await this.withAuthRetry(() => WishApi.getMyStatus(wishId));
      if (res?.code === 0 && res?.data) {
        this.myStatus = {
          isJoined: Boolean(res.data.isJoined),
          canQuit: Boolean(res.data.canQuit),
          joinedTime: res.data.joinedTime || null,
        };
      }
      return res;
    },

    /** 获取分享卡片配置 */
    async fetchShareInfo(wishId) {
      const res = await this.withAuthRetry(() => WishApi.getShareInfo(wishId));
      if (res?.code === 0 && res?.data) {
        this.shareInfo = res.data;
      } else if (res?.code === 5001) {
        uni.showToast({
          title: res.msg || '活动已截单锁定，暂不支持分享扩散',
          icon: 'none',
        });
      }
      return res;
    },

    /** 确认加入并绑定身份 */
    async joinWish(wishId, payload) {
      const res = await this.withAuthRetry(() => WishApi.join(wishId, payload));
      if (res?.code === 0) {
        this.profile = {
          realName: payload.realName,
          dormOrStudentNo: payload.dormOrStudentNo,
        };
        this.hasProfile = true;
        this.myStatus = {
          isJoined: true,
          canQuit: true,
          joinedTime: new Date().toISOString(),
        };
      } else if (res?.code === 5001 || res?.code === 5002 || res?.code === 4001) {
        uni.showToast({
          title: res.msg || (res.code === 5002 ? '您已加入该心愿' : '当前活动不可加入'),
          icon: 'none',
        });
      } else if (res && res.code !== 4003) {
        uni.showToast({
          title: res.msg || '加入失败，请稍后再试',
          icon: 'none',
        });
      }
      return res;
    },

    /** 退出心愿（级联清理） */
    async quitWish(wishId) {
      const res = await this.withAuthRetry(() => WishApi.quit(wishId, { confirm: true }));
      if (res?.code === 0) {
        this.myStatus = defaultMyStatus();
      } else if (res?.code === 5001 || res?.code === 5003 || res?.code === 4001) {
        uni.showToast({
          title: res.msg || (res.code === 5001 ? '活动已截单，无法退出' : '您不在当前活动名单中'),
          icon: 'none',
        });
      } else if (res && res.code !== 4003) {
        uni.showToast({
          title: res.msg || '退出失败，请稍后再试',
          icon: 'none',
        });
      }
      return res;
    },

    /** 倒计时归零后本地切换为已截单状态 */
    markDetailCutoff() {
      if (!this.detail) return;
      this.detail = {
        ...this.detail,
        status: 2,
        statusText: '已截单',
        remainingSeconds: 0,
      };
      this.myStatus = {
        ...this.myStatus,
        canQuit: false,
      };
    },
  },

  persist: {
    enabled: true,
    strategies: [
      {
        key: 'wish-store',
        paths: ['token', 'tokenExpireAt', 'hasProfile', 'profile'],
      },
    ],
  },
});

export default wish;
