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
      'Until live PayPal is connected, demo checkout does not charge a real account.',
    ],
  },
  privacy: {
    title: 'Privacy policy',
    body: [
      'Questions, draw history, mute settings, hall preference, and purchase state are stored in this browser’s local storage so the hall can remember your scrolls.',
      'If you upload a face photo for the Taoist, the picture is processed in your browser and a small copy is kept only in this browser’s local storage. It is not uploaded to a server. Remove the photo on the draw page, or clear site data, to delete it.',
      'This preview does not create a user account. Clearing site data removes local history and any saved face.',
      'When PayPal is configured, PayPal processes payment details under PayPal’s own privacy policy. This site receives order status, not full card numbers.',
      'Contact: c77917819@gmail.com.',
      'Do not submit sensitive personal data in a fortune question.',
    ],
  },
} as const

export function Legal({ kind }: { kind: keyof typeof COPY }) {
  const { t } = useLocale()
  const page = COPY[kind]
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
