import { close_api, delay, send, startService } from "./utils/utils.js";

async function main() {
  const t = process.env.TOKEN
  const uid = process.env.USERID

  if (!t || !uid) {
    throw new Error("参数错误！请检查")
  }

  // 启动本地 API 服务
  const api = startService()
  await delay(2000)

  // 北京时间日期，格式 YYYY-MM-DD
  const date = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10)

  const headers = { 'cookie': 'token=' + t + '; userid=' + uid }

  try {
    // 刷新令牌
    const res = await send("/login/token", "GET", headers)
    if (res.status == 1) {
      console.log("token刷新成功")
    } else {
      console.log("响应内容")
      console.dir(res, { depth: null })
      throw new Error("token刷新失败")
    }

    // 使用上游当前可用的领取接口，每天只调用一次
    const cr = await send(`/youth/day/vip?receive_day=${date}`, "GET", headers)
    if (cr.status === 1) {
      console.log("领取成功：" + date)
    } else {
      const msg = String(cr.error_msg || cr.msg || "")
      // 131001 = 今日已领取过（上游作者确认），视为成功
      if (cr.error_code === 131001 || /已领取|重复|已经领取/.test(msg)) {
        console.log("今日已领取，跳过：" + date)
      } else {
        console.log("响应内容")
        console.dir(cr, { depth: null })
        throw new Error("领取失败：" + msg + (cr.error_code ? " (code=" + cr.error_code + ")" : ""))
      }
    }

    // 校验会员到期时间
    const vip_details = await send("/user/vip/detail", "GET", headers)
    if (vip_details.status === 1) {
      console.log(`今天是：${date}`)
      const item = vip_details.data && vip_details.data.busi_vip && vip_details.data.busi_vip[0]
      console.log(`VIP到期时间：${item ? item.vip_end_time : '未知'}`)
    } else {
      console.log("响应内容")
      console.dir(vip_details, { depth: null })
      throw new Error("获取失败")
    }
  } catch (error) {
    throw error
  } finally {
    close_api(api)
  }

  if (api.killed) {
    // 强制关闭进程，否则 GitHub Actions 不会停止
    process.exit(0)
  }
}

main()
