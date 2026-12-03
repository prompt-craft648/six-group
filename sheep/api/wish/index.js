import request from '@/sheep/request';
import { baseUrl } from '@/sheep/config';

const WISH_TOKEN_KEY = 'wish_token';

/** 读取心愿模块访问令牌 */
export const getWishToken = () => {
  return uni.getStorageSync(WISH_TOKEN_KEY) || '';
};

/** 写入心愿模块访问令牌 */
export const setWishToken = (token) => {
  if (token) {
    uni.setStorageSync(WISH_TOKEN_KEY, token);
  } else {
    uni.removeStorageSync(WISH_TOKEN_KEY);
  }
};

/** 清除心愿模块访问令牌 */
export const clearWishToken = () => {
  uni.removeStorageSync(WISH_TOKEN_KEY);
};

/** 构建携带 token 的请求头（登录接口除外） */
const buildAuthHeader = () => {
  const token = getWishToken();
  return token ? { token } : {};
};

/** 第 6 组加入心愿模块 API（统一前缀 /api/admin/） */
const WishApi = {
  /** 1. 微信静默登录接口 */
  wxLogin: (code) => {
    return request({
      baseURL: baseUrl,
      url: '/api/admin/auth/wx-login',
      method: 'POST',
      data: { code },
      custom: {
        showLoading: false,
        showError: false,
        isToken: false,
      },
    });
  },

  /** 2. 用户身份信息预加载接口 */
  getProfile: () => {
    return request({
      baseURL: baseUrl,
      url: '/api/admin/user/profile',
      method: 'GET',
      header: buildAuthHeader(),
      custom: {
        showLoading: false,
        showError: false,
        isToken: false,
      },
    });
  },

  /** 3. 心愿活动详情接口 */
  getDetail: (wishId) => {
    return request({
      baseURL: baseUrl,
      url: `/api/admin/wish/${wishId}/detail`,
      method: 'GET',
      header: buildAuthHeader(),
      custom: {
        showLoading: true,
        showError: false,
        isToken: false,
      },
    });
  },

  /** 4. 获取分享卡片配置接口 */
  getShareInfo: (wishId) => {
    return request({
      baseURL: baseUrl,
      url: `/api/admin/wish/${wishId}/share-info`,
      method: 'GET',
      header: buildAuthHeader(),
      custom: {
        showLoading: false,
        showError: false,
        isToken: false,
      },
    });
  },

  /** 5. 参与成员列表接口 */
  getMembers: (wishId, params = { page: 1, limit: 12 }) => {
    return request({
      baseURL: baseUrl,
      url: `/api/admin/wish/${wishId}/members`,
      method: 'GET',
      params,
      header: buildAuthHeader(),
      custom: {
        showLoading: false,
        showError: false,
        isToken: false,
      },
    });
  },

  /** 6. 当前用户参与状态查询接口 */
  getMyStatus: (wishId) => {
    return request({
      baseURL: baseUrl,
      url: `/api/admin/wish/${wishId}/my-status`,
      method: 'GET',
      header: buildAuthHeader(),
      custom: {
        showLoading: false,
        showError: false,
        isToken: false,
      },
    });
  },

  /** 7. 确认加入并绑定身份接口 */
  join: (wishId, data) => {
    return request({
      baseURL: baseUrl,
      url: `/api/admin/wish/${wishId}/join`,
      method: 'POST',
      data,
      header: buildAuthHeader(),
      custom: {
        showLoading: true,
        loadingMsg: '提交中',
        showError: false,
        isToken: false,
      },
    });
  },

  /** 8. 退出心愿接口（级联清理） */
  quit: (wishId, data = { confirm: true }) => {
    return request({
      baseURL: baseUrl,
      url: `/api/admin/wish/${wishId}/quit`,
      method: 'POST',
      data,
      header: buildAuthHeader(),
      custom: {
        showLoading: true,
        loadingMsg: '退出中',
        showError: false,
        isToken: false,
      },
    });
  },
};

export default WishApi;
