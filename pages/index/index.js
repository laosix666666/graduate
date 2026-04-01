const app = getApp();
Page({
  data: {
      connected: "",
      banners: [
        { id: 1, url: 'https://images.unsplash.com/photo-1589118949245-7d38baf380d6?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&q=80', title: '智能戒指，守护健康' },
        { id: 2, url: 'https://images.unsplash.com/photo-1555680202-c86f0e12f086?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&q=80', title: '实时监测，科学分析' }
      ],
      products: [
        { id: 1, name: 'SmartRing Pro', price: '1299', desc: '全天候心率血氧监测', icon: '❤️' },
        { id: 2, name: 'SmartRing Lite', price: '699', desc: '轻量化佩戴体验', icon: '🔋' }
      ],
      loading: false,
      error: null,
      activeTab: 0,
      showDetail: false,
      currentProduct: null,
      buyCount: 1,
      selectedSpec: '曜石黑',
      specs: ['曜石黑', '珍珠白', '钛金银'],
      ringTime: '',
      batteryLevel: '',
      batteryState: '',
      // 心率检测相关状态
      hrStatus: 'ready', // 'ready' | 'detecting' | 'success' | 'failed'
      hrTip: '',
      heartRate: '--',
      hrv: '--',
      stress: '--',
      temperature: '--',
      wearStatusText: '未佩戴',
      // 血氧检测相关状态
      oxStatus: 'ready', // 'ready' | 'detecting' | 'success' | 'failed'
      oxTip: '',
      oxygen: '--',
      oxygenHeartRate: '--',
      oxygenTemperature: '--',
      oxygenWearStatusText: '未佩戴',
      StatusText: '就绪',
      TempTest: '--'
  },
  onLoad() {
    this.initPage();
  },
  initPage() {
    this.setData({ loading: true });
    // 模拟接口请求
    setTimeout(() => {
      this.setData({ loading: false });
    }, 1000);
  },
  onPullDownRefresh() {
    this.initPage();
    wx.stopPullDownRefresh();
  },
  onShareAppMessage() {
    return {
      title: 'SmartRing - 您的智能健康管家',
      path: '/pages/index/index'
    };
  },
  switchTab(e) {
    const index = parseInt(e.currentTarget.dataset.index);
    this.setData({ activeTab: index });
  },

  openDetail(e) {
    const id = e.currentTarget.dataset.id;
    const product = this.data.products.find(p => p.id === id);
    this.setData({
      currentProduct: product,
      showDetail: true,
      buyCount: 1,
      selectedSpec: '曜石黑'
    });
  },

  closeDetail() {
    this.setData({ showDetail: false });
  },

  // 数量加减逻辑
  handleCountChange(e) {
    const delta = parseInt(e.currentTarget.dataset.delta);
    let newCount = this.data.buyCount + delta;
    if (newCount < 1) newCount = 1;
    this.setData({ buyCount: newCount });
  },

  // 规格选择逻辑
  handleSpecSelect(e) {
    const spec = e.currentTarget.dataset.spec;
    this.setData({ selectedSpec: spec });
  },

  // 加入购物车逻辑
  handleAddToCart() {
    if (!this.data.currentProduct) return;
    wx.showToast({
      title: '已加入购物车',
      icon: 'success'
    });
    this.closeDetail();
  },

  onShow() {
      this.setData({
          connected: app.globalData.bleStatus
      })
      this.watchBLE()
  },
  buildTimeSyncFrame() {
    const frameType = 0x00;
    const frameId = 0x00;
    const cmd = 0x10;
    const subcmd = 0x00;
    // 当前Unix时间（毫秒）
    const unixTime = Date.now();
    const timeBytes = [];
    let t = BigInt(unixTime);
    for (let i = 0; i < 8; i++) {
      timeBytes.push(Number(t & 0xffn));
      t >>= 8n;
    }
    const timezone = 0x08;
    const frame = [
      frameType,
      frameId,
      cmd,
      subcmd,
      ...timeBytes,
      timezone
    ];
    // 拼接成十六进制字符串（空格分隔）
    const hexStr = frame.map(b => b.toString(16).padStart(2, "0")).join(" ");
    console.log("时间同步帧:", hexStr);
    return hexStr;
  },
  syncTime() {
    const hexStr = this.buildTimeSyncFrame();
    app.globalData.ble.send(hexStr);
  },
  getTime() {
    app.globalData.ble.send("00 00 10 01");
  },
  getBattery() {
    app.globalData.ble.send("00 00 12 00");
  },
  getBatteryState() {
    app.globalData.ble.send("00 00 12 01");
  },
  measureHeartRate() {
    if (this.data.hrStatus === 'detecting') {
      wx.showToast({ title: '正在检测中，请稍候', icon: 'none' });
      return;
    }

    // 状态流转：开始检测
    this.setData({
      hrStatus: 'detecting',
      hrTip: '检测中...',
      heartRate: '--',
      hrv: '--',
      stress: '--',
      temperature: '--'
    });

    // 发送 BLE 指令
    app.globalData.ble.send("00 00 31 00 1e 19 00 00 00");

    // 异常处理：30秒超时机制
    if (this.hrTimeout) clearTimeout(this.hrTimeout);
    this.hrTimeout = setTimeout(() => {
      if (this.data.hrStatus === 'detecting') {
        this.setData({
          hrStatus: 'failed',
          hrTip: '检测超时'
        });
        wx.showModal({
          title: '检测失败',
          content: '由于长时间未收到心率数据，检测已超时，请确保正确佩戴戒指。',
          showCancel: false
        });
      }
    }, 30000);
  },
  measureBloodOxygen() {
    if (this.data.oxStatus === 'detecting') {
      wx.showToast({ title: '正在检测血氧中', icon: 'none' });
      return;
    }

    // 状态流转：开始检测
    this.setData({
      oxStatus: 'detecting',
      oxTip: '采集中...',
      oxygen: '--',
      oxygenHeartRate: '--',
      oxygenTemperature: '--'
    });

    // 发送 BLE 指令 (00 00 32 00 ...)
    app.globalData.ble.send("00 00 32 00 1e 19 00 00");

    // 异常处理：30秒超时机制
    if (this.oxTimeout) clearTimeout(this.oxTimeout);
    this.oxTimeout = setTimeout(() => {
      if (this.data.oxStatus === 'detecting') {
        this.setData({
          oxStatus: 'failed',
          oxTip: '检测超时'
        });
        wx.showModal({
          title: '检测失败',
          content: '血氧检测超时，请确保手指已正确放入戒指。',
          showCancel: false
        });
      }
    }, 30000);
  },
  measureTemperature() {
    app.globalData.ble.send("00 00 34 00 00");
  },
  watchBLE() {
      let that = this
      if (app.globalData.ble) {
          app.globalData.ble.listen(res => {
              if (res.type == "response") {
                  const arr = res.data;  // Uint8Array
                  // 转成十六进制字符串
                  const hexStr = Array.from(arr).map(b => ('00' + b.toString(16)).slice(-2).toUpperCase()).join(' ');
                  console.log("收到设备消息:", hexStr);
                  this.handleResponse(hexStr);
                  console.log('收到设备消息响应：', res)
              }
          })
      }
  },
  parseTimeSyncResponse(bytes) {
    if (bytes.length < 13) {
      console.error("❌ 数据长度不足，无法解析");
      return null;
    }
    const timeBytes = bytes.slice(4, 12);
    const timezone = bytes[12];
    const hexStr = Array.from(timeBytes)
      .reverse() // 变成大端可读顺序
      .map(b => b.toString(16).padStart(2, "0"))
      .join(""); // 拼成十六进制字符串
    // 加上0x前缀
    const hexFull = "0x" + hexStr;
    console.log(hexFull)
    const unixMsBig = Number(hexFull);
    console.log(unixMsBig)
    const date = new Date(unixMsBig);
    // 格式化为人类可读时间
    const humanTime = date.toLocaleString().replace("T", " ").replace("Z", "");
    console.log("🕒 时间同步响应解析结果:", humanTime);
    return humanTime;
  },
  handleResponse(hexStr) {
    // 示例：根据协议判断命令码
    const bytes = hexStr.trim().split(/\s+/);
    if (hexStr.includes("00 00 12 00")) {
      if (bytes.length >= 5) {
        // 取第5个字节（下标4），转十进制
        const batteryDec = parseInt(bytes[4], 16);
        this.setData({ batteryLevel: `${batteryDec}%` });
        console.log("🔋 电量:", batteryDec + "%");
      } else {
        console.warn("⚠️ 数据长度不足，无法解析电量");
      }
    } else if (hexStr.includes("00 00 10 00")) {
      this.setData({ isSyncTime: "时间同步成功" });
    } else if (hexStr.includes("00 00 10 01")) {
      const time=this.parseTimeSyncResponse(bytes);
      this.setData({ ringTime:`${time}`});
    } else if (hexStr.includes("00 00 12 01")) {
      if (bytes.length >= 5) {
        // 取第5个字节（下标4），转十进制
        const State = parseInt(bytes[4], 16);
        if(State==0){
          this.setData({batteryState:"未充电"})
        } else if(State==1){
          this.setData({batteryState:"充电中"})
        } else if(State==2){
          this.setData({batteryState:"充满"})
        }
      } else {
        console.warn("⚠️ 数据长度不足，无法解析状态");
      }
    } else if (hexStr.includes("00 00 31 00")) {
      // 成功解析数据，清除超时
      if (this.hrTimeout) {
        clearTimeout(this.hrTimeout);
        this.hrTimeout = null;
      }

      if (bytes.length >= 10) {
        let wearStatus = "";
        let status = 'success';
        let tip = '测量成功';

        if(bytes[4]==0x00){
          wearStatus = "未佩戴";
          status = 'failed';
          tip = '测量失败：未佩戴';
        } else if(bytes[4]==0x01){
          wearStatus = "佩戴中";
        } else if(bytes[4]==0x02){
          wearStatus = "充电中不允许采集";
          status = 'failed';
          tip = '测量失败：充电中';
        } else if(bytes[4]==0x03){
          wearStatus = "采集中";
          status = 'detecting';
          tip = '检测中...';
        } else if(bytes[4]==0x04){
          wearStatus = "繁忙不执行";
          status = 'failed';
          tip = '测量失败：系统繁忙';
        }

        const heartRate = parseInt(bytes[5], 16);
        const hrv = parseInt(bytes[6], 16);
        const stress = parseInt(bytes[7], 16);
        const timeBytes = bytes.slice(8, 10);
        const hexStr = Array.from(timeBytes)
          .reverse() 
          .map(b => b.toString(16).padStart(2, "0"))
          .join(""); 
        const hexFull = "0x" + hexStr;
        const tempRaw = Number(hexFull);
        const temperature = (tempRaw * 0.01).toFixed(2);

        this.setData({
          wearStatusText: wearStatus,
          heartRate: heartRate > 0 ? heartRate : '--',
          hrv: hrv > 0 ? hrv : '--',
          stress: stress > 0 ? stress : '--',
          temperature: temperature,
          hrStatus: status,
          hrTip: tip
        });

        if (status === 'success' && heartRate > 0) {
          wx.showToast({ title: '测量成功', icon: 'success' });
        } else if (status === 'failed') {
          wx.showToast({ title: tip, icon: 'none' });
        }
      } 
    } else if (hexStr.includes("00 00 32 00")) {
      // 成功解析数据，清除超时
      if (this.oxTimeout) {
        clearTimeout(this.oxTimeout);
        this.oxTimeout = null;
      }

      if (bytes.length >= 9) {
        let wearStatus = "";
        let status = 'success';
        let tip = '采集成功';

        if(bytes[4]==0x00){
          wearStatus = "未佩戴";
          status = 'failed';
          tip = '失败：未佩戴';
        } else if(bytes[4]==0x01){
          wearStatus = "佩戴中";
        } else if(bytes[4]==0x02){
          wearStatus = "充电中不允许采集";
          status = 'failed';
          tip = '失败：充电中';
        } else if(bytes[4]==0x03){
          wearStatus = "采集中";
          status = 'detecting';
          tip = '采集中...';
        } else if(bytes[4]==0x04){
          wearStatus = "繁忙不执行";
          status = 'failed';
          tip = '失败：系统繁忙';
        }

        const oxygenHeartRate = parseInt(bytes[5], 16);
        const oxygen = parseInt(bytes[6], 16);
        const timeBytes = bytes.slice(7, 9);
        const hexStr = Array.from(timeBytes)
          .reverse() 
          .map(b => b.toString(16).padStart(2, "0"))
          .join(""); 
        const hexFull = "0x" + hexStr;
        const tempRaw = Number(hexFull);
        const temperature = (tempRaw * 0.01).toFixed(2);

        this.setData({
          oxygenWearStatusText: wearStatus,
          oxygenHeartRate: oxygenHeartRate > 0 ? oxygenHeartRate : '--',
          oxygen: oxygen > 0 ? oxygen : '--',
          oxygenTemperature: temperature,
          oxStatus: status,
          oxTip: tip
        });

        if (status === 'success' && oxygen > 0) {
          wx.showToast({ title: '血氧采集成功', icon: 'success' });
        } else if (status === 'failed') {
          wx.showToast({ title: tip, icon: 'none' });
        }
      } 
    }else if (hexStr.includes("00 00 34 00")) {
      if (bytes.length >= 7) {
        if(bytes[4]==0x00){
          this.setData({StatusText:"测量中"})
        } else if(bytes[4]==0x01){
          this.setData({StatusText:"测量完成"})
        } else if(bytes[4]==0x02){
          this.setData({StatusText:"测量失败并结束"})
        } else if(bytes[4]==0x03){
          this.setData({StatusText:"繁忙，不执行"})
        } 
        const timeBytes = bytes.slice(5, 7);
        const hexStr = Array.from(timeBytes)
          .reverse() // 变成大端可读顺序
          .map(b => b.toString(16).padStart(2, "0"))
          .join(""); // 拼成十六进制字符
        // 加上0x前缀
        const hexFull = "0x" + hexStr;
        console.log(hexFull)
        // 转成BigInt
        const tempRaw = Number(hexFull);
        const temperature = tempRaw * 0.01;
        this.setData({
          TempTest: temperature.toFixed(2)
        });
      } 
    }else if (hexStr.includes("00 00 32 FF 64")) {
      this.setData({oxygenWearStatusText:"采集完成"})
    }
  },
})
