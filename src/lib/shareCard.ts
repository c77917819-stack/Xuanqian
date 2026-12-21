import type { Stick } from '../types'

export async function downloadShareCard(stick: Stick, question: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1440
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.fillStyle = '#0E0F12'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.strokeStyle = '#C9A24B'
  ctx.lineWidth = 8
  ctx.strokeRect(48, 48, 984, 1344)

  ctx.fillStyle = '#C9A24B'
  ctx.font = '36px serif'
  ctx.textAlign = 'center'
  ctx.fillText('玄籤道觀  ·  Xuanqian', 540, 140)

  ctx.fillStyle = '#B3261E'
  ctx.fillRect(470, 180, 140, 140)
  ctx.fillStyle = '#F3EBDD'
  ctx.font = '72px serif'
  ctx.fillText(stick.level, 540, 275)

  ctx.fillStyle = '#F3EBDD'
  ctx.font = '42px serif'
  ctx.fillText(`Lot ${stick.number}  ·  ${stick.titleEn}`, 540, 380)
  ctx.fillStyle = '#C9A24B'
  ctx.font = '28px sans-serif'
  ctx.fillText(stick.levelEn, 540, 430)

  ctx.fillStyle = '#F3EBDD'
  ctx.font = '48px serif'
  stick.poem.forEach((line, index) => {
    ctx.fillText(line, 540, 530 + index * 70)
  })

  ctx.fillStyle = '#CBBFA8'
  ctx.font = '28px serif'
  stick.poemEn.forEach((line, index) => {
    wrapText(ctx, line, 540, 860 + index * 70, 860, 36)
  })

  ctx.fillStyle = '#C9A24B'
  ctx.font = '24px sans-serif'
  const asked = question.trim() ? `Asked: ${question.trim()}` : 'A temple lot for reflection'
  wrapText(ctx, asked, 540, 1180, 860, 32)
  ctx.fillStyle = '#C9A24B'
  ctx.font = '32px serif'
  const blessing =
    stick.level === '上上' || stick.level === '上吉'
      ? { zh: '福生无量天尊', en: 'May boundless blessings be with you' }
      : stick.level === '中平' || stick.level === '下' || stick.level === '下下'
        ? { zh: '道法自然', en: 'Follow the way of nature' }
        : { zh: '道炁长存', en: 'May the Dao’s spirit endure' }
  ctx.fillText(blessing.zh, 540, 1274)
  ctx.fillStyle = '#CBBFA8'
  ctx.font = '22px serif'
  ctx.fillText(blessing.en, 540, 1306)
  ctx.font = '20px sans-serif'
  ctx.fillText('For entertainment purposes only', 540, 1340)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) return
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `xuanqian-lot-${stick.number}.png`
  link.click()
  URL.revokeObjectURL(url)
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
) {
  const words = text.split(' ')
  let line = ''
  let offset = 0
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width > maxWidth) {
      ctx.fillText(line, x, y + offset)
      line = word
      offset += lineHeight
    } else {
      line = next
    }
  }
  if (line) ctx.fillText(line, x, y + offset)
}
