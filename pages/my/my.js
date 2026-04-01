Page({
  data: {
    isLogin: false,
    userInfo: null,
    username: '',
    password: ''
  },

  handleInputChange: function(e) {
    const { field } = e.currentTarget.dataset;
    this.setData({
      [field]: e.detail.value
    });
  },

  handleLogin: function() {
    const { username, password } = this.data;
    if (!username || !password) {
      wx.showToast({
        title: '请输入用户名和密码',
        icon: 'none'
      });
      return;
    }
    // 模拟登录
    wx.showLoading({ title: '登录中...' });
    setTimeout(() => {
      wx.hideLoading();
      this.setData({
        isLogin: true,
        userInfo: {
          nickName: username,
          avatarUrl: '/images/my.png'
        }
      });
      wx.showToast({ title: '登录成功' });
    }, 1000);
  },

  handleRegister: function() {
    const { username, password } = this.data;
    if (!username || !password) {
      wx.showToast({
        title: '请输入用户名和密码',
        icon: 'none'
      });
      return;
    }
    // 模拟注册
    wx.showLoading({ title: '注册中...' });
    setTimeout(() => {
      wx.hideLoading();
      wx.showToast({ title: '注册成功，请登录' });
    }, 1000);
  },

  handleLogout: function() {
    this.setData({
      isLogin: false,
      userInfo: null,
      username: '',
      password: ''
    });
  }
})