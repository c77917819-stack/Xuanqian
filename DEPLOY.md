# 玄籤道觀上线准备

当前还没有外面的服务器，也还没有正式域名。站点地址仍是占位的 `https://xuanqian.example`。这份说明只准备以后上线要用的启动方式和配置，不代表已经部署。

## 生产启动

```bash
npm ci
npm run build
NODE_ENV=production PORT=8787 node server/index.mjs
```

`npm run build` 会做 TypeScript 检查、前端构建和预渲染。构建产物在 `dist/`，由 `server/index.mjs` 提供。

用进程管理器保持服务运行，例如 systemd。工作目录是项目根目录。

## 环境变量

见 `.env.production.example`。不要把真实密钥写进仓库。

| 变量 | 作用 |
| --- | --- |
| `NODE_ENV=production` | 关闭演示结账和快捷登录；没有 SMTP 时不把注册验证码写进日志 |
| `PUBLIC_SITE_URL` / `VITE_SITE_URL` | 域名确定后改成 `https://正式域名`，然后重新构建 |
| `XUANQIAN_DB_PATH` | SQLite 文件的持久路径，放在发布目录之外 |
| `PAYPAL_CLIENT_ID` / `PAYPAL_CLIENT_SECRET` | PayPal REST API 凭据。PayPal 网站登录密码不能代替它们 |
| `PAYPAL_PLAN_MONTHLY` / `PAYPAL_PLAN_YEARLY` | VIP 订阅计划 ID |
| `PAYPAL_WEBHOOK_ID` | PayPal webhook ID，用于校验回调签名 |
| `SMTP_*` | 注册验证码邮件 |
| `COOKIE_SECURE` | 默认在 production 下给会话 cookie 加 `Secure`，需要 HTTPS |

`ALLOW_DEMO_CHECKOUT=1` 和 `ALLOW_QUICK_LOGIN=1` 只给本机开发用。生产环境即使设置了也不会打开。

没有 PayPal API 凭据时：

- `/api/config` 返回 `paymentsEnabled: false`、`demoMode: false`
- 结账页显示支付暂未开通
- `/api/demo/checkout` 返回 403，不会发放付费权益

## 数据库

默认仍是 `data/xuanqian.sqlite`。上线时设置 `XUANQIAN_DB_PATH`，例如 `/var/lib/xuanqian/xuanqian.sqlite`。目录需要服务用户可写。定期备份这个文件，以及同目录的 `-wal`、`-shm`。

支付订单记在 `payment_orders`。同一笔 PayPal 订单或订阅只发放一次权益。

## HTTPS 反向代理示例

域名和证书准备好之后，可以由 Nginx 终止 HTTPS，再转到本机 Node：

```nginx
server {
  listen 443 ssl;
  server_name YOUR-DOMAIN.example;

  ssl_certificate     /etc/letsencrypt/live/YOUR-DOMAIN.example/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/YOUR-DOMAIN.example/privkey.pem;

  location / {
    proxy_pass http://127.0.0.1:8787;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto https;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  }
}
```

把 `YOUR-DOMAIN.example` 换成正式域名。证书路径按实际证书调整。

## 域名确定后

1. 把 `PUBLIC_SITE_URL` 和 `VITE_SITE_URL` 改成 `https://正式域名`。
2. 重新执行 `npm run build`，让 canonical、sitemap、robots 和 Open Graph 使用正式地址。
3. 确认 `https://正式域名/og-cover.png` 返回 PNG。

## PayPal 收款还缺什么

还没有配置 PayPal REST 的 Client ID 和 Secret，也没有 VIP 计划 ID 和 webhook ID。这些要在 PayPal 开发者后台创建应用后取得。网站登录邮箱和密码不是这些 API 凭据。

Webhook 地址以后是 `https://正式域名/api/paypal/webhook`。需要在 PayPal 后台为该地址订阅这些事件：`PAYMENT.CAPTURE.COMPLETED`、`BILLING.SUBSCRIPTION.ACTIVATED`、`PAYMENT.SALE.COMPLETED`。

代码里的续费处理：

- 首次开通由确认订阅、`BILLING.SUBSCRIPTION.ACTIVATED` 或第一笔 `PAYMENT.SALE.COMPLETED` 发放一次 VIP。同一订阅之后再收到首次付款相关事件，不会重复发放。
- 之后每一期续费扣款成功会发来 `PAYMENT.SALE.COMPLETED`。服务器按订阅的已完成周期数，和已经记过的续费次数比较；确认是新的一期续费时，在当前到期日（若已过期则从当天）往后延长一个周期：月付 31 天，年付 365 天。
- 同一笔扣款（同一个 sale id）重复通知不会再次延长。首次付款的通知即使晚于续费通知到达，也只记为首次付款，不会再延长一次。
- 这些判断已在本地用模拟的 PayPal 回调核对过，没有连接真实 PayPal。接入真实收款后，仍需在 PayPal 沙盒里走一遍开通和续费。
