<template>
  <su-popup
    :show="show"
    type="center"
    :round="24"
    :isMaskClick="!submitting"
    @close="handleClose"
    @maskClick="handleClose"
  >
    <view class="quit-modal ss-flex-col ss-col-center">
      <view class="warn-icon-wrap">
        <uni-icons type="info-filled" color="#FAAD14" size="42" />
      </view>
      <view class="modal-title">退出心愿确认</view>
      <view class="modal-desc">
        退出后您将从本次活动成员名单中移除，若已填报明细数据将一并清空作废，请确认是否退出
      </view>

      <view class="btn-row ss-flex ss-row-between">
        <button class="ss-reset-button cancel-btn" :disabled="submitting" @tap="handleClose">
          再想想
        </button>
        <button
          class="ss-reset-button confirm-btn"
          :class="{ 'is-disabled': submitting }"
          :disabled="submitting"
          @tap="handleConfirm"
        >
          {{ submitting ? '处理中...' : '确认退出' }}
        </button>
      </view>
    </view>
  </su-popup>
</template>

<script setup>
  import { ref } from 'vue';
  import sheep from '@/sheep';

  const props = defineProps({
    show: {
      type: Boolean,
      default: false,
    },
    wishId: {
      type: String,
      default: '',
    },
  });

  const emit = defineEmits(['update:show', 'quitted']);

  const wishStore = sheep.$store('wish');
  const submitting = ref(false);

  const handleClose = () => {
    if (submitting.value) return;
    emit('update:show', false);
  };

  const handleConfirm = async () => {
    if (submitting.value) return;
    if (!props.wishId) {
      uni.showToast({ title: '缺少心愿活动编号', icon: 'none' });
      return;
    }

    submitting.value = true;
    try {
      const res = await wishStore.quitWish(props.wishId);
      if (res?.code === 0) {
        emit('update:show', false);
        emit('quitted', res.data || { quitSuccess: true });
      } else if (res?.code === 5001 || res?.code === 5003) {
        emit('update:show', false);
        emit('quitted', { refreshOnly: true });
      }
    } finally {
      submitting.value = false;
    }
  };
</script>

<style lang="scss" scoped>
  .quit-modal {
    width: 600rpx;
    padding: 44rpx 36rpx 40rpx;
    box-sizing: border-box;
    text-align: center;
  }

  .warn-icon-wrap {
    margin-bottom: 16rpx;
  }

  .modal-title {
    font-size: 34rpx;
    font-weight: 700;
    color: #222222;
    margin-bottom: 18rpx;
  }

  .modal-desc {
    font-size: 26rpx;
    color: #666666;
    line-height: 1.6;
    background-color: #fffbe6;
    border: 1rpx solid #ffe58f;
    border-radius: 16rpx;
    padding: 20rpx 24rpx;
    margin-bottom: 36rpx;
    text-align: left;
  }

  .btn-row {
    width: 100%;
    gap: 24rpx;
  }

  .cancel-btn,
  .confirm-btn {
    flex: 1;
    height: 82rpx;
    line-height: 82rpx;
    border-radius: 41rpx;
    font-size: 28rpx;
    font-weight: 600;
    text-align: center;
  }

  .cancel-btn {
    background-color: #f4f5f7;
    color: #555555;
  }

  .confirm-btn {
    background-color: #ff4d4f;
    color: #ffffff;

    &.is-disabled {
      opacity: 0.65;
    }
  }
</style>
