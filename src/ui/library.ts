import { catalog, services } from '../content/catalog.ts'
import { variants } from '../content/variants.ts'
import { nextShift } from '../progress.ts'
import type { Save } from '../storage.ts'
import { escape as e, icon, number } from './html.ts'

export function library(save: Save, tab: 'library' | 'progress') {
  const outcomes = save.archive.map(entry => entry.outcome)
  const seen = new Set(outcomes.map(outcome => outcome.id))
  const stable = outcomes.filter(outcome => outcome.result === 'stable').length
  const checked = outcomes.slice(-3).filter(outcome => outcome.checkedRecovery).length
  const suggestion = nextShift(catalog, outcomes, 'review')
  const title = tab === 'library' ? 'آرشیو شیفت‌ها' : 'کارنامهٔ کشیک'
  return `
  <main class="wrap library" id="main" tabindex="-1">
    <div class="context"><div class="breadcrumbs">${icon(tab === 'library' ? 'archive' : 'bars', 17)} ${title}</div><span class="saved-label">پیشرفت همین مرورگر</span></div>
    <div class="library-head"><div><h1 id="shift-title" tabindex="-1">${title}</h1><p class="lead">${number(seen.size)} از ${number(catalog.length)} پروندهٔ مستقل را تمام کرده‌ای.</p></div>
    <div class="inline-buttons">${tab === 'library' ? '<button class="button" data-cmd="jump" data-id="practice-panel">تمرین آزاد</button>' : ''}<button class="button primary" data-cmd="${save.session ? 'desk' : 'next'}">${icon('play', 18)} ${save.session ? 'بازگشت به شیفت' : 'شیفت بعدی'}</button></div></div>
    ${tab === 'progress' ? `
      <div class="stat-grid">
        <article class="stat"><span>پروندهٔ تمام‌شده</span><strong>${number(seen.size)}</strong><small>از ${number(catalog.length)} پروندهٔ مستقل</small></article>
        <article class="stat"><span>بازیابی پایدار</span><strong>${number(stable)}</strong><small>از ${number(outcomes.length)} اجرای پایان‌یافته</small></article>
        <article class="stat"><span>بازبینی پس از اقدام</span><strong>${number(checked)}</strong><small>در سه شیفت اخیر</small></article>
      </div>
      <section class="panel profile-panel"><h2>مرور مهارت</h2>
        <p>${checked ? '‏در شیفت‌های اخیر بعد از زمان اثر اقدام، شاهد دیگری هم بررسی کردی.' : 'بعد از زمان اثر یک اقدام، دوباره شواهد را بررسی کن تا بازیابی کاربر را تأیید کنی.'}</p>
        <button class="button" data-cmd="review-next" ${suggestion && outcomes.length >= 3 ? '' : 'disabled'}>یک مسئله برای مرور</button>
        ${outcomes.length < 3 ? '<p class="meta">مرور پس از پایان سه شیفت فعال می‌شود.</p>' : ''}
      </section>
      <section class="panel profile-panel"><h2>ذخیره و بازیابی</h2><p>فایل شامل شیفت جاری، شاخه و کارنامهٔ محلی است.</p>
        <div class="inline-buttons"><button class="button" data-cmd="export">${icon('download', 18)} دانلود ذخیره</button>
        <button class="button" data-cmd="import">${icon('upload', 18)} واردکردن ذخیره</button></div>
      </section>
    ` : `
      <div class="catalog-list">${catalog.map(meta => {
        const latest = save.archive.findLast(entry => entry.outcome.id === meta.id)
        const service = services[meta.service]
        const draft = (save.session?.id === meta.id && !save.session.main.finished) || save.drafts?.some(session => session.id === meta.id)
        return `<article class="panel catalog-card">
          <span class="section-tag">${icon('layers', 17)} ${e(service.name)} · ${['', 'مقدماتی', 'میانی', 'پیشرفته'][meta.difficulty]}</span>
          <h2>${e(meta.title)}</h2>
          <div class="inline-buttons">
            <button class="button" data-cmd="start" data-id="${e(meta.id)}">${draft ? 'ادامهٔ شیفت' : seen.has(meta.id) ? 'بازی دوباره' : 'شروع شیفت'}</button>
            ${latest ? `<button class="button" data-cmd="open-replay" data-id="${e(meta.id)}">مرور</button>` : ''}
          </div>
        </article>`
      }).join('')}</div>
      <section class="panel profile-panel" id="practice-panel" tabindex="-1"><h2>تمرین آزاد</h2><p>با یک بذر مشخص ترافیک همان مدل را دوباره امتحان کن. ${number(variants.length)} واریانت با شرایط شروع متفاوت هم در دسترس است.</p>
        <form id="practice-form" class="practice-form">
          <label>پرونده <select id="practice-case" required>${catalog.map(meta => `<option value="${e(meta.id)}">${e(meta.title)} · ${e(services[meta.service].name)}</option>`).join('')}</select></label>
          <label>شرایط تمرین <select id="practice-variant"><option value="">شرایط اصلی پروندهٔ انتخابی</option>${variants.map(variant => `<option value="${e(variant.id)}">${e(variant.title)}</option>`).join('')}</select></label>
          <label>بذر <input type="number" id="practice-seed" min="0" max="4294967295" step="1" value="73" required dir="ltr"></label>
          <button class="button" type="submit">شروع تمرین</button>
        </form>
        ${save.practiceHistory?.length ? `<div class="inline-buttons practice-history">${save.practiceHistory.slice(-4).reverse().map(session => `<button class="button small" data-cmd="open-replay" data-id="${e(session.id)}" data-key="${e(session.key)}">مرور تمرین · ${e(variants.find(item => item.id === session.variant)?.title ?? catalog.find(item => item.id === session.id)?.title)}</button>`).join('')}</div>` : ''}
      </section>
    `}
  </main>`
}
