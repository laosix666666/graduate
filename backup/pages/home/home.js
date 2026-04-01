const app = getApp();
import { BLE } from "../../utils/btls/ble";
const emitter = app.globalData.emitter
Page({
    data: {
        respond: [],
        sendText:'',
        batteryLevel: '',
        connectStatus: "",
    },
    onShow() {
        this.watchBLE()
    },
    gotoblue() {
        wx.navigateTo({
            url: '/pages/blue/blue',
        });
    },
    startconnect() {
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
                        wx.showModal({
                            title: "提示",
                            content: "没有打开蓝牙",
                            showCancel: false,
                            confirmText: "确定",
                        });
                    } else {
                        this.setData({
                            connectStatus: res.data
                        })
                        app.globalData.bleStatus = res.data
                    }
                }
            })
        }
    },
    gotocommunication() {
      wx.navigateTo({
          url: '/pages/index/index',
      });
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
            connectStatus: ""
        })

    },
    onInputChange(e) {
      this.setData({
          sendText: e.detail.value
      })
    },
    writedata() {
        const { sendText } = this.data;
        if (!sendText) {
            wx.showToast({ title: '请输入要发送的数据', icon: 'none' });
            return;
        }
        wx.showLoading({
            title: "正在发送...",
        });
        setTimeout(() => {
            wx.hideLoading()
        }, 1000);
        app.globalData.ble.send(sendText);
    },
    watchBLE() {
        if (app.globalData.ble) {
            app.globalData.ble.listen(res => {
                 if (res.type == "response") {
                    const arr = res.data;  // Uint8Array
                    // 转成十六进制字符串
                    const hexStr = Array.from(arr).map(b => ('00' + b.toString(16)).slice(-2).toUpperCase()).join(' ');
                    console.log("收到设备消息:", hexStr);
                    
                    // 将新响应加入数组
                    const newList = this.data.respond.concat(hexStr);
                    this.setData({ respond: newList });
                    console.log('收到设备消息响应：', res)
                }
            })
        }
    }
});