const app = getApp();
import { BLE } from "../../utils/btls/ble";
const emitter = app.globalData.emitter
Page({
    data: {
        respond: [],
        connectStatus: "",
        ringStatus: 'disconnected', // 'disconnected' | 'connecting' | 'connected' | 'detecting' | 'completed'
        detectionProgress: 0,
        theme: 'light'
    },
    
    // 模拟检测过程
    startDetection() {
      if (this.data.ringStatus !== 'connected' && this.data.ringStatus !== 'completed') {
        wx.showToast({ title: '请先连接戒指', icon: 'none' });
        return;
      }
      this.setData({ ringStatus: 'detecting', detectionProgress: 0 });
      let progress = 0;
      const timer = setInterval(() => {
        progress += 5;
        this.setData({ detectionProgress: progress });
        if (progress >= 100) {
          clearInterval(timer);
          this.setData({ ringStatus: 'completed' });
          wx.showToast({ title: '检测完成', icon: 'success' });
        }
      }, 100);
    },

    onShow() {
        this.watchBLE()
        // 监听系统主题变化 (可选，小程序通常在 app.js 处理或通过 media query)
    },
    gotoblue() {
        wx.navigateTo({
            url: '/pages/blue/blue',
        });
    },
    startconnect() {
        this.setData({ ringStatus: 'connecting' });
        const ble = new BLE("BCL603",emitter)
        app.globalData.ble = ble
        this.openBLE()
        app.globalData.ble.init()
    },
    openBLE() {
        if (app.globalData.ble) {
            app.globalData.ble.listen(res => {
              console.log("事件数据：", res);
                if (res.type == 'connect') {
                    if (res.data == "未打开适配器") {
                        this.setData({ ringStatus: 'disconnected' });
                        wx.showModal({
                            title: "提示",
                            content: "没有打开蓝牙",
                            showCancel: false,
                            confirmText: "确定",
                        });
                    } else if (res.data == "蓝牙已连接") {
                        this.setData({
                            connectStatus: res.data,
                            ringStatus: 'connected'
                        })
                        app.globalData.bleStatus = res.data
                    } else if (res.data == "未找到设备") {
                        this.setData({ ringStatus: 'disconnected' });
                    }
                }
            })
        }
    },
    closeblue() {
        wx.showLoading({
            title: "正在停止...",
        });
        app.globalData.ble.close()
        setTimeout(() => {
            wx.hideLoading()
        }, 1000);
        app.globalData.bleStatus = false
        this.setData({
            respond: [],
            connectStatus: "",
            ringStatus: 'disconnected',
            detectionProgress: 0
        })
    },
    gotocommunication() {
      wx.navigateTo({
          url: '/pages/index/index',
      });
    },
    onInputChange(e) {
      this.setData({
          sendText: e.detail.value
      })
    },
    
    watchBLE() {
        if (app.globalData.ble) {
            app.globalData.ble.listen(res => {
                 if (res.type == "response") {
                    const arr = res.data;  // Uint8Array
                    // 转成十六进制字符串
                    const hexStr = Array.from(arr).map(b => ('00' + b.toString(16)).slice(-2).toUpperCase()).join(' ');
                    console.log("收到设备消息:", hexStr);
                    
                    // 性能优化：使用路径更新，避免传输整个数组
                    const index = this.data.respond.length;
                    this.setData({ 
                        [`respond[${index}]`]: hexStr 
                    });
                    console.log('收到设备消息响应：', res)
                }
            })
        }
    }
});