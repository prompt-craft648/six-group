<template>
  <s-layout title="拼单详情" navbar="normal" :onShareAppMessage="wxShareData">
    <!-- 空状态 / 心愿不存在 -->
    <s-empty
      v-if="!loading && (!wishId || wishStore.notFound || !detail)"
      icon="/static/internet-empty.png"
      :text="!wishId ? '缺少心愿活动编号' : '该心愿活动不存在或已失效'"
      :showAction="true"
      actionText="返回上一页"
      @clickAction="handleBack"
    />

    <view v-else-if="detail" class="wish-detail-page">
      <!-- 顶部活动状态卡片 -->
      <view class="hero-card">
        <view class="hero-top ss-flex ss-row-between ss-col-top">
          <view class="wish-title">{{ detail.title }}</view>
          <view class="status-tag" :class="statusTagClass">
            {{ statusLabel }}
          </view>
        </view>

        <view class="initiator-row ss-flex ss-col-center">
          <image
            class="initiator-avatar"
            :src="detail.initiatorAvatar || defaultAvatar"
            mode="aspectFill"
          />
          <text class="initiator-name">发起人：{{ detail.initiatorName || '班级同学' }}</text>
        </view>

        <view class="countdown-bar ss-flex ss-row-between ss-col-center">
          <view class="ss-flex ss-col-center">
            <uni-icons type="calendar" size="16" :color="isCollecting ? '#FF6B35' : '#8C8C8C'" />
            <text class="countdown-label">
              {{ isCollecting ? '截单倒计时' : '活动状态' }}
            </text>
          </view>
          <view class="countdown-value" :class="{ 'is-ended': !isCollecting }">
            {{ isCollecting ? formattedCountdown : statusLabel }}
          </view>
        </view>
      </view>

      <!-- 活动规则说明卡片 -->
      <view class="section-card">
        <view class="section-header ss-flex ss-row-between ss-col-center">
          <view class="section-title">活动规则说明</view>
          <text class="section-tip">查看规则</text>
        </view>
        <view class="rule-content">
          {{ detail.ruleDesc || '暂无规则说明，请按活动要求及时确认加入并填报需求。' }}
        </view>
      </view>

      <!-- 已加入成员看板卡片 -->
      <view class="section-card">
        <view class="section-header ss-flex ss-row-between ss-col-center">
          <view class="section-title">已加入成员 {{ memberTotal }}人</view>
          <view class="view-all-btn ss-flex ss-col-center" @tap="goMembersPage">
            <text>查看全部</text>
            <uni-icons type="right" size="14" color="#888888" />
          </view>
        </view>

        <view v-if="previewMembers.length > 0" class="member-grid">
          <view v-for="item in previewMembers" :key="item.userId" class="member-item">
            <image class="member-avatar" :src="item.avatarUrl || defaultAvatar" mode="aspectFill" />
            <view class="member-name ss-line-1">{{ item.name || '同学' }}</view>
          </view>
        </view>
        <view v-else class="member-empty">暂无人加入，快来成为第一位参与者吧</view>
      </view>

      <!-- 当前用户参与状态与退出入口 -->
      <view v-if="myStatus.isJoined" class="section-card joined-status-card">
        <view class="ss-flex ss-row-between ss-col-center">
          <view>
            <view class="joined-badge-row ss-flex ss-col-center">
              <uni-icons type="checkbox-filled" size="18" color="#52C41A" />
              <text class="joined-text">您已加入该心愿</text>
            </view>
            <view v-if="myStatus.joinedTime" class="joined-time">
              加入时间：{{ myStatus.joinedTime }}
            </view>
          </view>

          <button
            v-if="isCollecting && myStatus.canQuit"
            class="ss-reset-button quit-btn"
            @tap="showQuitModal = true"
          >
            退出心愿
          </button>
        </view>
      </view>
      <view v-else-if="isCollecting" class="notice-banner ss-flex ss-col-center">
        <uni-icons type="info" size="16" color="#FF6B35" />
        <text class="notice-text">未加入前暂限制明细填报，点击下方“立即加入心愿”即可开启</text>
      </view>

      <!-- 底部固定操作栏 -->
      <view class="bottom-placeholder" />
      <view class="bottom-bar ss-flex ss-row-between ss-col-center">
        <!-- #ifdef MP-WEIXIN -->
        <button class="ss-reset-button share-btn" open-type="share" :disabled="!isCollecting">
          分享到群
        </button>
        <!-- #endif -->
        <!-- #ifndef MP-WEIXIN -->
        <button class="ss-reset-button share-btn" :disabled="!isCollecting" @tap="handleShare">
          分享到群
        </button>
        <!-- #endif -->

        <button
          v-if="isCollecting && !myStatus.isJoined"
          class="ss-reset-button primary-btn"
          @tap="showJoinModal = true"
        >
          立即加入心愿
        </button>
        <button
          v-else-if="isCollecting && myStatus.isJoined"
          class="ss-reset-button primary-btn"
          @tap="goFillPage()"
        >
          去填报需求
        </button>
        <button v-else class="ss-reset-button primary-btn is-disabled" disabled>
          {{ Number(detail.status) === 3 ? '活动已结束' : '活动已截单' }}
        </button>
      </view>
    </view>

    <!-- 确认加入并绑定身份弹窗 -->
    <join-identity-modal v-model:show="showJoinModal" :wishId="wishId" @joined="handleJoined" />

    <!-- 退出心愿二次确认弹窗 -->
    <quit-confirm-modal v-model:show="showQuitModal" :wishId="wishId" @quitted="handleQuitted" />
  </s-layout>
</template>

<script setup>
  import { computed, ref } from 'vue';
  import { onLoad, onPullDownRefresh, onUnload } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  import JoinIdentityModal from './components/join-identity-modal.vue';
  import QuitConfirmModal from './components/quit-confirm-modal.vue';

  const wishStore = sheep.$store('wish');
  const defaultAvatar = '/static/img/shop/default_avatar.png';

  const wishId = ref('');
  const loading = ref(true);
  const showJoinModal = ref(false);
  const showQuitModal = ref(false);
  const countdownSeconds = ref(0);
  const lastRedirectUrl = ref('');
  let timer = null;

  const detail = computed(() => wishStore.detail);
  const myStatus = computed(() => wishStore.myStatus);
  const memberTotal = computed(() => wishStore.memberTotal);
  const previewMembers = computed(() => (wishStore.members || []).slice(0, 12));
  const isCollecting = computed(() => Number(detail.value?.status) === 1);

  const statusLabel = computed(() => {
    if (detail.value?.statusText) return detail.value.statusText;
    const status = Number(detail.value?.status);
    if (status === 1) return '集愿中';
    if (status === 2) return '已截单';
    if (status === 3) return '已结束';
    return '未知状态';
  });

  const statusTagClass = computed(() => {
    const status = Number(detail.value?.status);
    if (status === 1) return 'status-collecting';
    if (status === 2) return 'status-locked';
    return 'status-ended';
  });

  const formattedCountdown = computed(() => {
    const total = Math.max(0, Number(countdownSeconds.value) || 0);
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const pad = (n) => String(n).padStart(2, '0');
    if (days > 0) {
      return `${days}天${pad(hours)}小时${pad(minutes)}分${pad(seconds)}秒`;
    }
    return `${pad(hours)}小时${pad(minutes)}分${pad(seconds)}秒`;
  });

  const wxShareData = computed(() => {
    const info = wishStore.shareInfo;
    return {
      title: info?.shareTitle || detail.value?.title || '邀请你加入班级心愿拼单',
      path: info?.sharePath || `/pages/wish/detail?wishId=${wishId.value}`,
      imageUrl: info?.coverImgUrl || '',
    };
  });

  const stopTimer = () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  };

  const startCountdown = () => {
    stopTimer();
    if (!detail.value || Number(detail.value.status) !== 1) {
      countdownSeconds.value = 0;
      return;
    }
    let remain = Number(detail.value.remainingSeconds);
    if (Number.isNaN(remain) && detail.value.deadlineTimestamp) {
      remain = Math.max(
        0,
        Math.floor((Number(detail.value.deadlineTimestamp) - Date.now()) / 1000),
      );
    }
    countdownSeconds.value = Math.max(0, remain || 0);
    if (countdownSeconds.value <= 0) {
      wishStore.markDetailCutoff();
      return;
    }

    timer = setInterval(() => {
      if (countdownSeconds.value <= 1) {
        countdownSeconds.value = 0;
        stopTimer();
        wishStore.markDetailCutoff();
        return;
      }
      countdownSeconds.value -= 1;
    }, 1000);
  };

  const refreshAll = async () => {
    if (!wishId.value) return;
    await Promise.all([
      wishStore.fetchDetail(wishId.value),
      wishStore.fetchMyStatus(wishId.value),
      wishStore.fetchMembers(wishId.value, 1, 12),
      wishStore.fetchShareInfo(wishId.value),
    ]);
    startCountdown();
  };

  onLoad(async (options) => {
    wishId.value = options?.wishId || options?.id || '';
    const queryToken = options?.token || '';
    loading.value = true;
    try {
      if (wishId.value) {
        await wishStore.ensureAuth(queryToken);
        await refreshAll();
      }
    } finally {
      loading.value = false;
    }
  });

  onPullDownRefresh(async () => {
    await refreshAll();
    uni.stopPullDownRefresh();
  });

  onUnload(() => {
    stopTimer();
  });

  const handleBack = () => {
    uni.navigateBack({
      fail: () => {
        uni.switchTab({ url: '/pages/index/index' });
      },
    });
  };

  const goMembersPage = () => {
    if (!wishId.value) return;
    uni.navigateTo({
      url: `/pages/wish/members?wishId=${wishId.value}`,
    });
  };

  const goFillPage = (targetUrl = '') => {
    const url = targetUrl || lastRedirectUrl.value || `/pages/wish/fill?wishId=${wishId.value}`;
    uni.navigateTo({
      url,
      fail: () => {
        uni.showToast({
          title: '您已加入心愿，需求填报页暂未接入',
          icon: 'none',
        });
      },
    });
  };

  const handleShare = async () => {
    if (!isCollecting.value || !wishId.value) return;
    const res = await wishStore.fetchShareInfo(wishId.value);
    if (res?.code !== 0) return;
    const shareText = `${wxShareData.value.title} ${wxShareData.value.path}`;
    uni.setClipboardData({
      data: shareText,
      success: () => {
        uni.showToast({
          title: '已复制邀请链接，可粘贴分享到群',
          icon: 'none',
        });
      },
    });
  };

  const handleJoined = async (payload) => {
    if (payload?.redirectUrl) {
      lastRedirectUrl.value = payload.redirectUrl;
    }
    await refreshAll();
    if (!payload?.alreadyJoined && !payload?.cutoff) {
      uni.showToast({ title: '加入成功', icon: 'success' });
      if (payload?.redirectUrl) {
        setTimeout(() => {
          goFillPage(payload.redirectUrl);
        }, 400);
      }
    }
  };

  const handleQuitted = async (payload) => {
    await refreshAll();
    if (payload?.quitSuccess) {
      const msg =
        payload.clearedCount > 0
          ? `已退出心愿并清理 ${payload.clearedCount} 条明细`
          : '已退出该心愿';
      uni.showToast({ title: msg, icon: 'none' });
    }
  };
</script>

<style lang="scss" scoped>
  .wish-detail-page {
    padding: 24rpx 24rpx 40rpx;
    background-color: #f6f7f9;
    min-height: 100vh;
    box-sizing: border-box;
  }

  .hero-card {
    background: linear-gradient(135deg, #fff5f0 0%, #ffffff 100%);
    border-radius: 24rpx;
    padding: 32rpx;
    margin-bottom: 24rpx;
    box-shadow: 0 6rpx 24rpx rgba(0, 0, 0, 0.04);
  }

  .hero-top {
    gap: 16rpx;
    margin-bottom: 24rpx;
  }

  .wish-title {
    flex: 1;
    font-size: 38rpx;
    font-weight: 700;
    color: #1f1f1f;
    line-height: 1.4;
  }

  .status-tag {
    flex-shrink: 0;
    padding: 8rpx 20rpx;
    border-radius: 999rpx;
    font-size: 24rpx;
    font-weight: 600;

    &.status-collecting {
      background-color: #fff2e8;
      color: #ff5722;
    }

    &.status-locked {
      background-color: #fff7e6;
      color: #fa8c16;
    }

    &.status-ended {
      background-color: #f0f0f0;
      color: #8c8c8c;
    }
  }

  .initiator-row {
    margin-bottom: 24rpx;
  }

  .initiator-avatar {
    width: 48rpx;
    height: 48rpx;
    border-radius: 50%;
    margin-right: 14rpx;
    background-color: #eeeeee;
  }

  .initiator-name {
    font-size: 26rpx;
    color: #555555;
  }

  .countdown-bar {
    background-color: #fff8f3;
    border: 1rpx solid #ffd8bf;
    border-radius: 16rpx;
    padding: 18rpx 24rpx;
  }

  .countdown-label {
    font-size: 26rpx;
    color: #666666;
    margin-left: 10rpx;
  }

  .countdown-value {
    font-size: 28rpx;
    font-weight: 700;
    color: #ff4d4f;

    &.is-ended {
      color: #8c8c8c;
    }
  }

  .section-card {
    background-color: #ffffff;
    border-radius: 24rpx;
    padding: 28rpx 32rpx;
    margin-bottom: 24rpx;
    box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.03);
  }

  .section-header {
    margin-bottom: 20rpx;
  }

  .section-title {
    font-size: 30rpx;
    font-weight: 700;
    color: #222222;
  }

  .section-tip {
    font-size: 24rpx;
    color: #999999;
  }

  .rule-content {
    font-size: 26rpx;
    color: #555555;
    line-height: 1.7;
    white-space: pre-wrap;
  }

  .view-all-btn {
    font-size: 26rpx;
    color: #888888;
    gap: 4rpx;
  }

  .member-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 24rpx 16rpx;
  }

  .member-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 0;
  }

  .member-avatar {
    width: 88rpx;
    height: 88rpx;
    border-radius: 50%;
    background-color: #f0f0f0;
    margin-bottom: 10rpx;
  }

  .member-name {
    width: 100%;
    font-size: 24rpx;
    color: #444444;
    text-align: center;
  }

  .member-empty {
    font-size: 26rpx;
    color: #999999;
    text-align: center;
    padding: 24rpx 0;
  }

  .joined-status-card {
    border: 1rpx solid #d9f7be;
    background-color: #f6ffed;
  }

  .joined-badge-row {
    gap: 8rpx;
  }

  .joined-text {
    font-size: 28rpx;
    font-weight: 600;
    color: #389e0d;
  }

  .joined-time {
    font-size: 22rpx;
    color: #777777;
    margin-top: 8rpx;
  }

  .quit-btn {
    padding: 0 28rpx;
    height: 64rpx;
    line-height: 64rpx;
    border-radius: 32rpx;
    border: 1rpx solid #ff7875;
    background-color: #ffffff;
    color: #ff4d4f;
    font-size: 24rpx;
    font-weight: 600;
  }

  .notice-banner {
    background-color: #fff7f0;
    border-radius: 16rpx;
    padding: 20rpx 24rpx;
    gap: 10rpx;
  }

  .notice-text {
    flex: 1;
    font-size: 24rpx;
    color: #d46b08;
    line-height: 1.5;
  }

  .bottom-placeholder {
    height: 140rpx;
  }

  .bottom-bar {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 20rpx 28rpx calc(20rpx + env(safe-area-inset-bottom));
    background-color: #ffffff;
    box-shadow: 0 -6rpx 24rpx rgba(0, 0, 0, 0.06);
    gap: 20rpx;
    z-index: 99;
  }

  .share-btn {
    width: 240rpx;
    height: 84rpx;
    line-height: 84rpx;
    border-radius: 42rpx;
    background-color: #fff2e8;
    color: #ff5722;
    font-size: 28rpx;
    font-weight: 600;
    text-align: center;

    &[disabled] {
      opacity: 0.5;
    }
  }

  .primary-btn {
    flex: 1;
    height: 84rpx;
    line-height: 84rpx;
    border-radius: 42rpx;
    background: linear-gradient(90deg, #ff6b35 0%, #ff4d4f 100%);
    color: #ffffff;
    font-size: 30rpx;
    font-weight: 600;
    text-align: center;

    &.is-disabled {
      background: #d9d9d9;
      color: #ffffff;
    }
  }
</style>
