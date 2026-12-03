<template>
  <su-popup
    :show="show"
    type="center"
    :round="24"
    :isMaskClick="!submitting"
    @close="handleClose"
    @maskClick="handleClose"
  >
    <view class="join-modal">
      <view class="modal-header ss-flex ss-row-between ss-col-center">
        <view class="modal-title">确认加入并绑定身份</view>
        <view class="close-btn" @tap="handleClose">
          <uni-icons type="closeempty" size="20" color="#999999" />
        </view>
      </view>
      <view class="modal-subtitle">请确认个人身份信息，方便发起人后续认人与对账</view>

      <view class="form-group">
        <view class="form-label">
          <text class="required-star">*</text>
          真实姓名
        </view>
        <uni-easyinput
          v-model="form.realName"
          :maxlength="10"
          :clearable="true"
          placeholder="请输入真实姓名（2~10个字符）"
          :inputBorder="true"
        />
      </view>

      <view class="form-group">
        <view class="form-label">
          <text class="required-star">*</text>
          宿舍号或学号
        </view>
        <uni-easyinput
          v-model="form.dormOrStudentNo"
          :maxlength="30"
          :clearable="true"
          placeholder="例：四号楼302"
          :inputBorder="true"
        />
      </view>

      <button
        class="ss-reset-button submit-btn"
        :class="{ 'is-disabled': submitting }"
        :disabled="submitting"
        @tap="handleSubmit"
      >
        {{ submitting ? '提交中...' : '确认加入并开启填报' }}
      </button>
    </view>
  </su-popup>
</template>

<script setup>
  import { reactive, ref, watch } from 'vue';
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

  const emit = defineEmits(['update:show', 'joined']);

  const wishStore = sheep.$store('wish');
  const submitting = ref(false);
  const form = reactive({
    realName: '',
    dormOrStudentNo: '',
  });

  const syncFormFromProfile = () => {
    form.realName = wishStore.profile?.realName || '';
    form.dormOrStudentNo = wishStore.profile?.dormOrStudentNo || '';
  };

  watch(
    () => props.show,
    async (visible) => {
      if (!visible) return;
      syncFormFromProfile();
      await wishStore.fetchProfile();
      syncFormFromProfile();
    },
  );

  const handleClose = () => {
    if (submitting.value) return;
    emit('update:show', false);
  };

  const handleSubmit = async () => {
    if (submitting.value) return;
    const realName = (form.realName || '').trim();
    const dormOrStudentNo = (form.dormOrStudentNo || '').trim();

    if (realName.length < 2 || realName.length > 10) {
      uni.showToast({ title: '请输入 2~10 个字符的真实姓名', icon: 'none' });
      return;
    }
    if (dormOrStudentNo.length < 1 || dormOrStudentNo.length > 30) {
      uni.showToast({ title: '请输入 1~30 个字符的宿舍号或学号', icon: 'none' });
      return;
    }
    if (!props.wishId) {
      uni.showToast({ title: '缺少心愿活动编号', icon: 'none' });
      return;
    }

    submitting.value = true;
    try {
      const res = await wishStore.joinWish(props.wishId, {
        realName,
        dormOrStudentNo,
      });
      if (res?.code === 0) {
        emit('update:show', false);
        emit('joined', res.data || {});
      } else if (res?.code === 5002) {
        emit('update:show', false);
        emit('joined', { alreadyJoined: true });
      } else if (res?.code === 5001) {
        emit('update:show', false);
        emit('joined', { cutoff: true });
      }
    } finally {
      submitting.value = false;
    }
  };
</script>

<style lang="scss" scoped>
  .join-modal {
    width: 630rpx;
    padding: 40rpx 36rpx 44rpx;
    box-sizing: border-box;
  }

  .modal-header {
    margin-bottom: 12rpx;
  }

  .modal-title {
    font-size: 34rpx;
    font-weight: 700;
    color: #222222;
  }

  .close-btn {
    padding: 8rpx;
  }

  .modal-subtitle {
    font-size: 24rpx;
    color: #888888;
    line-height: 1.5;
    margin-bottom: 32rpx;
  }

  .form-group {
    margin-bottom: 28rpx;
  }

  .form-label {
    font-size: 26rpx;
    font-weight: 600;
    color: #333333;
    margin-bottom: 12rpx;
  }

  .required-star {
    color: #ff4d4f;
    margin-right: 6rpx;
  }

  .submit-btn {
    width: 100%;
    height: 88rpx;
    line-height: 88rpx;
    margin-top: 16rpx;
    border-radius: 44rpx;
    background: linear-gradient(90deg, #ff6b35 0%, #ff4d4f 100%);
    color: #ffffff;
    font-size: 30rpx;
    font-weight: 600;
    text-align: center;

    &.is-disabled {
      opacity: 0.65;
    }
  }
</style>
