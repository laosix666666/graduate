const app = getApp();
Page({
  data: {
      connected: "",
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
    app.globalData.ble.send("00 00 31 00 1e 19 00 00 00");
  },
  measureBloodOxygen() {
    app.globalData.ble.send("00 00 32 00 1e 19 00 00");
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
      if (bytes.length >= 10) {
        if(bytes[4]==0x00){
          this.setData({wearStatusText:"未佩戴"})
        } else if(bytes[4]==0x01){
          this.setData({wearStatusText:"佩戴"})
        } else if(bytes[4]==0x02){
          this.setData({wearStatusText:"充电中不允许采集"})
        } else if(bytes[4]==0x03){
          this.setData({wearStatusText:"采集中"})
        } else if(bytes[4]==0x04){
          this.setData({wearStatusText:"繁忙不执行"})
        }
        const heartRate = parseInt(bytes[5], 16);
        const hrv = parseInt(bytes[6], 16);
        const stress = parseInt(bytes[7], 16);
        const timeBytes = bytes.slice(8, 10);
        const hexStr = Array.from(timeBytes)
          .reverse() // 变成大端可读顺序
          .map(b => b.toString(16).padStart(2, "0"))
          .join(""); // 拼成十六进制字符
        // 加上0x前缀
        const hexFull = "0x" + hexStr;
        // 转成BigInt
        const tempRaw = Number(hexFull);
        const temperature = tempRaw * 0.01;
        this.setData({
          heartRate,
          hrv,
          stress,
          temperature: temperature.toFixed(2)
        });
      } 
    } else if (hexStr.includes("00 00 32 00")) {
      if (bytes.length >= 9) {
        if(bytes[4]==0x00){
          this.setData({oxygenWearStatusText:"未佩戴"})
        } else if(bytes[4]==0x01){
          this.setData({oxygenWearStatusText:"佩戴"})
        } else if(bytes[4]==0x02){
          this.setData({oxygenWearStatusText:"充电中不允许采集"})
        } else if(bytes[4]==0x03){
          this.setData({oxygenWearStatusText:"采集中"})
        } else if(bytes[4]==0x04){
          this.setData({oxygenWearStatusText:"繁忙不执行"})
        }
        const oxygenHeartRate = parseInt(bytes[5], 16);
        const oxygen = parseInt(bytes[6], 16);
        const timeBytes = bytes.slice(7, 9);
        const hexStr = Array.from(timeBytes)
          .reverse() 
          .map(b => b.toString(16).padStart(2, "0"))
          .join(""); // 拼成十六进制字符
        // 加上0x前缀
        const hexFull = "0x" + hexStr;
        // 转成BigInt
        const tempRaw = Number(hexFull);
        const temperature = tempRaw * 0.01;
        this.setData({
          oxygenHeartRate,
          oxygen,
          oxygenTemperature: temperature.toFixed(2)
        });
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
