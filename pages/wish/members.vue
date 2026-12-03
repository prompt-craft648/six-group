<template>
  <s-layout title="参与成员" navbar="normal">
    <view class="members-page">
      <view class="summary-bar ss-flex ss-row-between ss-col-center">
        <view class="summary-title">已加入成员 {{ total }} 人</view>
        <view class="summary-tip">按加入时间倒序展示</view>
      </view>

      <s-empty
        v-if="!loading && list.length === 0"
        icon="/static/internet-empty.png"
        text="暂无参与成员"
      />

      <view v-else class="member-list">
        <view
          v-for="(item, index) in list"
          :key="item.userId || index"
          class="member-row ss-flex ss-row-between ss-col-center"
        >
          <view class="ss-flex ss-col-center">
            <text class="member-index">{{ index + 1 }}</text>
            <image class="member-avatar" :src="item.avatarUrl || defaultAvatar" mode="aspectFill" />
            <view class="member-name">{{ item.name || '同学' }}</view>
          </view>
        </view>

        <uni-load-more :status="loadStatus" />
      </view>
    </view>
  </s-layout>
</template>

<script setup>
  import { ref } from 'vue';
  import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app';
  import sheep from '@/sheep';

  const wishStore = sheep.$store('wish');
  const defaultAvatar = '/static/img/shop/default_avatar.png';

  const wishId = ref('');
  const list = ref([]);
  const total = ref(0);
  const page = ref(1);
  const limit = 12;
  const loading = ref(false);
  const loadStatus = ref('more');

  const loadMembers = async (reset = false) => {
    if (!wishId.value || loading.value) return;
    if (!reset && loadStatus.value === 'noMore') return;

    const targetPage = reset ? 1 : page.value + 1;
    loading.value = true;
    loadStatus.value = 'loading';
    try {
      const res = await wishStore.fetchMembers(wishId.value, targetPage, limit);
      if (res?.code === 0 && res?.data) {
        const rows = Array.isArray(res.data.list) ? res.data.list : [];
        total.value = Number(res.data.total ?? rows.length);
        list.value = reset ? rows : [...list.value, ...rows];
        page.value = targetPage;
        loadStatus.value =
          list.value.length >= total.value || rows.length < limit ? 'noMore' : 'more';
      } else {
        loadStatus.value = 'more';
      }
    } finally {
      loading.value = false;
    }
  };

  onLoad(async (options) => {
    wishId.value = options?.wishId || options?.id || '';
    if (wishId.value) {
      await wishStore.ensureAuth(options?.token || '');
      await loadMembers(true);
    }
  });

  onPullDownRefresh(async () => {
    await loadMembers(true);
    uni.stopPullDownRefresh();
  });

  onReachBottom(() => {
    loadMembers(false);
  });
</script>

<style lang="scss" scoped>
  .members-page {
    padding: 24rpx;
    min-height: 100vh;
    background-color: #f6f7f9;
    box-sizing: border-box;
  }

  .summary-bar {
    background-color: #ffffff;
    border-radius: 20rpx;
    padding: 24rpx 28rpx;
    margin-bottom: 20rpx;
  }

  .summary-title {
    font-size: 30rpx;
    font-weight: 700;
    color: #222222;
  }

  .summary-tip {
    font-size: 24rpx;
    color: #999999;
  }

  .member-list {
    background-color: #ffffff;
    border-radius: 20rpx;
    padding: 8rpx 28rpx 20rpx;
  }

  .member-row {
    padding: 22rpx 0;
    border-bottom: 1rpx solid #f2f2f2;

    &:last-child {
      border-bottom: none;
    }
  }

  .member-index {
    width: 48rpx;
    font-size: 26rpx;
    color: #999999;
    font-weight: 600;
  }

  .member-avatar {
    width: 76rpx;
    height: 76rpx;
    border-radius: 50%;
    background-color: #f0f0f0;
    margin-right: 20rpx;
  }

  .member-name {
    font-size: 28rpx;
    color: #222222;
    font-weight: 500;
  }
</style>
