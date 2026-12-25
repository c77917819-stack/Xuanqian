import { useLocale } from '../context/Locale'
import { Ambient } from '../components/Ambient'
import { Seo } from '../components/Seo'
import { PAGE_META } from '../seo/site'

const COPY = {
  terms: {
    title: 'Terms',
    body: [
      'Xuanqian offers literary fortune-stick draws for entertainment purposes only.',
      'Nothing on this site is medical, legal, financial, psychological, or investment advice. Do not make health, legal, or money decisions from a lot poem.',
      'Free users may draw once per day and receive the poem and fortune level. Personalized interpretations, packs, and VIP privileges are paid features.',
      'VIP subscriptions auto-renew monthly or yearly until cancelled. Cancel before the renewal date to avoid the next charge.',
      'The poems and stories on this site are original compositions written for this project.',
    ],
  },
  refund: {
    title: 'Refund policy',
    body: [
      'If a paid reading fails to unlock after a successful payment, contact c77917819@gmail.com and the owner will restore the reading or refund the charge.',
      'Unused reading packs may be refunded within 7 days if no credit from that pack has been used.',
      'VIP monthly or yearly plans may be cancelled at any time. Cancellation stops the next renewal. The current paid period remains active until it ends.',
      'Because readings are digital entertainment delivered immediately, used credits are generally not refundable except where required by law.',
      'Until PayPal checkout is connected, online payment stays closed and no charge is made.',
    ],
  },
  privacy: {
    title: 'Privacy policy',
    body: [
      'Questions, draw history, mute settings, hall preference, and purchase state are stored in this browser’s local storage so the hall can remember your scrolls.',
      'The hall currently shows the chosen Taoist or priestess. It does not offer face-photo upload. If an earlier version saved a face copy in this browser, it is no longer shown, and clearing site data deletes it.',
      'An account stores your email, draw history, and purchase state on the server. Account records remain until you ask for them to be deleted.',
      'When PayPal is configured, PayPal processes payment details under PayPal’s own privacy policy. This site receives order status, not full card numbers.',
      'Contact: c77917819@gmail.com.',
      'Do not submit sensitive personal data in a fortune question.',
    ],
  },
} as const


const COPY_ZH = {
  terms: {
    title: '使用条款',
    body: [
      '玄籤道觀提供文学向抽籤，仅供娱乐。',
      '本站内容不构成医疗、法律、财务、心理或投资建议。请勿依据籤诗做健康、法律或金钱决定。',
      '免费用户每天可抽籤一次，并看到籤诗与吉凶等级。个性化解读、解读包和 VIP 权益为付费内容。',
      'VIP 订阅会按月或按年自动续费，直到取消为止。请在续费日前取消，以免产生下一期费用。',
      '本站籤诗与故事均为本项目原创文字。',
    ],
  },
  refund: {
    title: '退款说明',
    body: [
      '若付款成功后付费解读未能解锁，请联系 c77917819@gmail.com，我们会恢复该次解读或退回这笔费用。',
      '未使用的解读包可在 7 天内申请退款，前提是该包中的次数一次都未使用。',
      'VIP 月付或年付可随时取消。取消后不再续订，当前已付费的周期仍可使用到结束。',
      '解读属于即时交付的数字娱乐内容，已使用的次数一般不予退款，法律另有规定的除外。',
      '在接入 PayPal 收款之前，在线支付保持关闭，不会产生扣款。',
    ],
  },
  privacy: {
    title: '隐私政策',
    body: [
      '问题、抽籤记录和购买状态保存在登录账号中，以便在不同设备上重新打开卷轴。静音、大殿偏好等设置保存在本浏览器。',
      '大殿目前显示所选的道长或女冠，不提供上传面容照片。若早先版本曾在本浏览器保存面容副本，现在不会再显示，清除站点数据即可删除。',
      '账号会在服务器保存邮箱、抽籤记录和购买状态。账号记录会保留，直到你提出删除。',
      '配置 PayPal 后，付款资料由 PayPal 按其隐私政策处理。本站只接收订单状态，不接收完整卡号。',
      '联系方式：c77917819@gmail.com。',
      '请勿在问事中提交敏感个人信息。',
    ],
  },
} as const

export function Legal({ kind }: { kind: keyof typeof COPY }) {
  const { t, locale } = useLocale()
  const page = locale === 'zh' ? COPY_ZH[kind] : COPY[kind]
  return (
    <main className="page legal-page">
      <Seo {...PAGE_META[kind]} />
      <Ambient />
      <section className="panel">
        <p className="eyebrow">{t('legal.eyebrow')}</p>
        <h1>{page.title}</h1>
        {page.body.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </section>
    </main>
  )
}
