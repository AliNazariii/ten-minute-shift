import { exercise } from '../case-format.ts'
import { researchExerciseMetadata as meta } from '../research-exercise-index.ts'
import { action, inspect, labels, sample, setting } from '../types.ts'

const handshake = exercise(meta.handshake, {
  healthy: { demand: 62, capacity: 89, latency: 140, deadline: 750, timeout: 420 },
  fault: { tailRate: .31, tailLatency: 480 },
  initialBacklog: 12,
  duration: 90,
  slo: { target: .95, window: 12, stableFor: 10, maxBacklog: 0 },
  intro: {
    user: 'سحر اولین تلاش تأیید خرید را خطادار می‌بیند. تأیید دوباره روی همان اتصال درنگ چندانی ندارد.',
    alert: 'رد تأیید در نخستین تماس با پردازه‌های جدید',
    scope: 'همان حساب با اتصال موجود و اتصال تازه نتیجهٔ متفاوتی می‌بیند.',
    decision: 'مهلت درخواست را با زمان برقراری اتصال و پاسخ اصلی بانک بسنج.',
    teammate: 'خود بانک در هر دو نمونه توی همون زمان جواب داده. تماس اول یه مرحله بیشتر داشته.',
  },
  hypotheses: labels('مهلت شامل ساخت اتصال امن هم می‌شود', 'بانک در همهٔ تماس‌ها کند شده', 'مهلت تنها بعد از وصل شدن آغاز می‌شود و هر دو مسیر یکی‌اند'),
  evidence: [
    { ...inspect('handshake-segments', 'ساخت اتصال و تأیید', 'نمونهٔ شروع، زمان ساخت اتصال را از پاسخ بانک جدا ثبت کرده است.', setting('timeout', 'مهلت هر کوشش', 'ms'), setting('tailLatency', 'زمان اضافهٔ برقراری', 'ms'), sample('attemptTimeouts', 'کوشش تمام‌شده به علت مهلت')), log: 'new connection 480ms + auth 140ms; reused connection auth 140ms' },
    inspect('handshake-users', 'نتیجهٔ کاربر', 'پاسخ بانک با نتیجه‌ای که کلاینت قبل از مهلت می‌بیند فرق دارد.', sample('ratio', 'تأیید به‌موقع'), sample('timedOut', 'تأیید منقضی')),
  ],
  actions: [
    action('prewarm-secure-connection', 'اتصال امن را قبل از پذیرش سفارش آماده کن', 'سفارش روی اتصال موجود می‌رود. مهلت درخواست همان مقدار می‌ماند.', 7, { tailRate: 0 }, 2),
    action('raise-attempt-budget', 'مهلت کوشش را تا ۷۰۰ میلی‌ثانیه بالا ببر', 'تأیید با اتصال تازه در مهلت کاربر جا می‌شود. درخواست ناسالم هم دیرتر رها می‌شود.', 3, { timeout: 700 }, 1),
    action('warm-bank-api', 'به سرویس بانک کارگر اضافه کن', 'ظرفیت دریافت بیشتر می‌شود. ساخت اتصال و مهلت آن همان است.', 5, { capacity: 115 }, 2),
  ],
  sourceIds: ['aws-retries'],
  eligible: 'هر درخواست تأیید با شناسهٔ سفارش که نتیجهٔ نهایی دارد.',
  good: 'تأیید در مهلت ۷۵۰ میلی‌ثانیه.',
  report: {
    cause: 'بودجهٔ ۴۲۰ میلی‌ثانیه‌ای شامل اتصال و پاسخ است. تماس تازه مجموعاً ۶۲۰ میلی‌ثانیه زمان پایه می‌خواهد.',
    decisions: 'ارزیابی مهلت با اتصال سرد نشان می‌دهد کدام دو اقدام ممکن‌اند. بازگذاشتن مهلت هزینهٔ نگه‌داشت منابع در خطا را دارد.',
    restoration: 'در حذف خطا، یک پردازهٔ تازه و یک اتصال از قبل موجود را مستقل بسنج.',
    distinction: 'در پرداخت کند، خود پاسخ بانک دیر است. اینجا کندی از اولین تماس و نبود استفادهٔ دوباره می‌آید.',
    assumptions: '۳۱٪ از آغازها تماس سرد فرض شده‌اند. هزینهٔ عملیاتیِ آماده‌سازی اتصال یک عدد مستقل است.',
    simulation: 'در شبیه‌سازی تو، ۱۴۰ به‌اضافهٔ ۴۸۰ از مهلت عادی عبور می‌کند و زیر بودجهٔ کاربر باقی می‌ماند.',
    question: 'کدام زمان را باید به مهلتِ تنظیم‌شدهٔ کتابخانه اضافه کنی یا از آن جدا بسنجی؟',
  },
  acceptance: { evidenceId: 'handshake-segments', correctHypothesis: 'h1', strategies: [['prewarm-secure-connection'], ['raise-attempt-budget']], alternative: ['warm-bank-api'] },
})

const expiry = exercise(meta.expiry, {
  healthy: { demand: 54, capacity: 88, destinationLoad: 19, destinationCapacity: 79, deadline: 1000, timeout: 2500 },
  fault: { dependencyErrorRate: .75 },
  events: [12, 36, 60, 84].flatMap(at => [{ at, set: { dependencyErrorRate: .015 } }, { at: at + 9, set: { dependencyErrorRate: .75 } }]),
  duration: 108,
  slo: { target: .95, window: 12, stableFor: 23, maxBacklog: 0 },
  intro: {
    user: 'آتوسا فهرست گفت‌وگوها را باز می‌کند. هر چند ثانیه، چند بازخوانی پیاپی کند یا خطادار می‌شود.',
    alert: 'موج خطا در دریافت فهرست گفتگو',
    scope: 'نسخهٔ برنامه ثابت است و موج از ورود کاربران تازه پیروی نمی‌کند.',
    decision: 'زمان اعتبار کلیدهای شبیه به هم را با درخواست تازه روی منبع مقایسه کن.',
    teammate: 'همهٔ اون فهرست‌ها تقریباً یه موقع ساخته شدن، می‌خوام زمان انقضاشون رو کنار هم ببینم.',
  },
  hypotheses: labels('نمونه‌های ذخیره‌شده با هم منقضی و درخواست‌ها به یکباره به منبع می‌رسند', 'موج هر بار از انتشار نسخهٔ جدید برنامه می‌آید', 'کاربرها هر بار تصادفی هم‌زمان درخواست‌های دوبرابر می‌فرستند'),
  evidence: [
    { ...inspect('expiry-clock', 'زمان انقضا و بازسازی', 'نمونهٔ شروع، چند کلید با زمان انقضای یکسان و موج بازسازی را کنار هم گذاشته است.', setting('dependencyErrorRate', 'سهم خطای بازسازی منبع'), sample('demand', 'درخواست تازه', 'عملیات/ثانیه'), sample('ratio', 'موفقیت به‌موقع')), log: 'activeKeys expiry_bucket=same refresh mode=parallel origin burst' },
    inspect('expiry-reserve', 'مسیر مستقل پاسخ', 'مسیر دوم بدون بازسازی هم‌زمان است و سهم کاربران قبلی خودش را دارد.', setting('destinationLoad', 'بار قبلی', 'عملیات/ثانیه'), setting('destinationCapacity', 'سقف مسیر', 'عملیات/ثانیه')),
  ],
  actions: [
    action('stagger-cache-refresh', 'زمان تازه‌سازی کلیدها را پخش کن', 'گره‌ها کار بازسازی را پخش می‌کنند. موج هم‌زمانی این کلیدها از مسیر پاسخ برداشته می‌شود.', 8, { isolateDependency: 1 }, 2),
    action('use-reserve-cache', 'فهرست را از خوشهٔ مستقل بگیر', 'درخواست‌ها از موج بازسازی دور می‌شوند و ظرفیت کاربران موجود مقصد را شریک می‌کنند.', 4, { diversion: 1 }, 3),
    action('prime-cache-once', 'نمونه‌ها را یک بار هم‌زمان پر کن', 'برای یک بازه پاسخ برمی‌گردد. همهٔ نمونه‌ها بزرگ‌ترین بخش بازسازی بعدی را دوباره هم‌زمان درخواست می‌دهند.', 2, { dependencyErrorRate: .01 }, 1),
  ],
  sourceIds: ['aws-caching', 'redis-expire'],
  eligible: 'هر دریافت فهرست گفت‌وگو با پاسخ نهایی در گروه شیفت.',
  good: 'پاسخ موفق تا یک ثانیه و حفظ مهلت کاربران مقصد.',
  report: {
    cause: 'عمرهای هم‌زمان موجب شدند که بار دیرتر در موج به منبع وارد شود، حتی با ورودی کاربر ثابت.',
    decisions: 'پخش زمان بازسازی منشأ موج را می‌گیرد. خوشهٔ مستقل سریع‌تر خدمت می‌دهد و هزینهٔ مقصد دارد.',
    restoration: 'از یک انقضای بعدی هم عبور کن و نرخ موفقیت را کنار خالی بودن صف ببین.',
    distinction: 'در ساخت فایل پیکربندی، محتوا عوض می‌شود. اینجا محتوا درست است و هم‌زمانی گرفتن آن بار می‌سازد.',
    assumptions: 'موج بازسازی با خطای منبع علامت‌گذاری شده. محدود کردن هم‌زمانی و ظرفیت‌ها انتخاب مدل‌اند.',
    simulation: 'در شبیه‌سازی تو، پرکردن یکباره بار اجرای دفعهٔ بعد را از مدل حذف نمی‌کند.',
    question: 'از دو زمان انقضای بعدی، چه علامتی می‌گوید بازسازی دیگر هم‌زمان نیست؟',
  },
  acceptance: { evidenceId: 'expiry-clock', correctHypothesis: 'h1', strategies: [['stagger-cache-refresh'], ['use-reserve-cache']], alternative: ['prime-cache-once'] },
})

const validator = exercise(meta.validator, {
  healthy: { demand: 58, capacity: 88, dependencyCapacity: 108, dependencyWork: 1, deadline: 1500, timeout: 8000 },
  fault: { dependencyWork: 2.45 },
  initialBacklog: 75,
  duration: 98,
  slo: { target: .95, window: 12, stableFor: 10, maxBacklog: 0 },
  intro: {
    user: 'حمید همان فایل قدیمی را باز می‌کند. نسخه عوض نشده ولی بارگیری برای بررسی طول می‌کشد.',
    alert: 'خواندن نسخهٔ ثابت از مهلت عبور می‌کند',
    scope: 'تعداد درخواست‌ها ثابت است. هر وارسی نسخه بدنهٔ کامل پاسخ را دوباره گرفته.',
    decision: 'حجم انتقال وارسی و نسخهٔ فایل را کنار هم بررسی کن.',
    teammate: 'اثر انگشت نسخه همونه. برای هر وارسی دوباره کل داده رو می‌فرستیم.',
  },
  hypotheses: labels('بازیابی کامل فایل برای وارسی نسخه گلوگاه بایت ساخته است', 'نسخه‌ها مدام فرق می‌کنند و هر بار دریافت کامل اجتناب‌ناپذیر است', 'پذیرش اولیه درخواست به سقف اتصال رسیده'),
  evidence: [
    { ...inspect('validator-transfer', 'اثرانگشت نسخه و بدنهٔ انتقال', 'نمونهٔ شروع نشان می‌دهد شناسهٔ نسخه همان است و مسیر بررسی پاسخ کامل برگشت داده.', setting('dependencyWork', 'بایت نسبی هر وارسی'), setting('dependencyCapacity', 'ظرفیت دادهٔ خواندن', 'بستهٔ پایه/ثانیه'), sample('capacity', 'وارسی ممکن', 'عملیات/ثانیه')), log: 'GET object current_etag=391c cached_etag=391c conditional=false status=200 body=full' },
    inspect('validator-users', 'انتظار بازخوانی', 'بالا رفتن حجم پاسخ باعث صف شده است. شمار درخواست‌ها را جدا ببین.', sample('demand', 'ورودی', 'عملیات/ثانیه'), sample('backlog', 'کار منتظر', 'عملیات')),
  ],
  actions: [
    action('send-version-condition', 'شناسهٔ نسخه را همراه وارسی بفرست', 'نسخهٔ یکسان با وضعیت تغییر نکرده و بدون بدنه پاسخ می‌گیرد. نسخهٔ متفاوت همچنان کامل برمی‌گردد.', 4, { dependencyWork: 1.15 }, 1),
    action('extend-validation-link', 'ظرفیت انتقال نسخه را موقتاً بالا ببر', 'وارسی‌ها همچنان بدنهٔ کامل می‌گیرند. پیوند رزرو ظرفیت بیشتر دارد.', 10, { dependencyCapacity: 188 }, 4),
    action('validator-grow-receive', 'به درگاه خواندن کارگر اضافه کن', 'سقف درگاه بالا می‌رود. وارسی به همان اندازه داده از پیوند می‌گیرد.', 4, { capacity: 120 }, 2),
  ],
  sourceIds: ['rfc9111', 'aws-ebs'],
  eligible: 'هر وارسیِ نسخهٔ فایل که پاسخی نهایی می‌گیرد.',
  good: 'گرفتن نسخهٔ معتبر یا پاسخ تغییر نکرده در مهلت ۱٫۵ ثانیه.',
  report: {
    cause: 'دریافت کامل برای فایل‌های بی‌تغییر مصرف انتقال به ازای هر عملیات را بالا برد.',
    decisions: 'وارسی شرطی پیش از انتقال، جا باز می‌کند. افزایش پیوند همان هزینهٔ بایت را نگه می‌دارد.',
    restoration: 'برای نمونهٔ بی‌تغییر پاسخ سبک و برای نمونهٔ تغییرکرده بدنهٔ صحیح بگیر. سپس صف را بازبینی کن.',
    distinction: 'در محدودیت دیسک، خود فایل‌ها بزرگ شده‌اند. اینجا همان بایت فقط به دلیل انتخاب پروتکل دوباره انتقال داده می‌شود.',
    assumptions: 'هزینهٔ متوسط مسیر شرطی به یک واحد تقریب خورده و فایل‌های تغییرکرده همچنان در آن حساب می‌شوند.',
    simulation: 'در شبیه‌سازی تو، سقف ۱۰۸ با هزینهٔ ۲٫۴۵ به ۴۴ وارسی در ثانیه تبدیل می‌شود.',
    question: 'کدام پاسخ ثابت می‌کند نسخهٔ یکسان را بدون گرفتن بدنه بررسی کرده‌ای؟',
  },
  acceptance: { evidenceId: 'validator-transfer', correctHypothesis: 'h1', strategies: [['send-version-condition'], ['extend-validation-link']], alternative: ['validator-grow-receive'] },
})

const snapshot = exercise(meta.snapshot, {
  healthy: { demand: 48, capacity: 75, destinationLoad: 36, destinationCapacity: 70, deadline: 900, timeout: 2100 },
  fault: { lag: 22, lagGrowth: 1 },
  duration: 100,
  slo: { target: .95, window: 12, stableFor: 10, maxBacklog: 0, maxLag: 1 },
  intro: {
    user: 'ندا پیام تازه را در یک پنجره می‌بیند. پنجره‌ای که از قبل باز بود پس از بازخوانی هنوز متن قبلی را نشان می‌دهد.',
    alert: 'دو پنجره دربارهٔ یک سفارش پیام توافق ندارند',
    scope: 'هر دو درخواست از یک پایگاه می‌آیند. تراکنش خواندن یکی از دو پنجره از قبل باز بوده.',
    decision: 'زمان شروع خواندنِ همان پنجره را با تراکنش تازه روی همان میزبان مقایسه کن.',
    teammate: 'از یه میزبان جواب گرفتن؛ خود نسخهٔ خواندن توی پنجرهٔ قدیمی ثابت مونده.',
  },
  hypotheses: labels('خواندن‌های یک تراکنش از تصویر ثابت استفاده می‌کنند', 'همانندساز از منبع اصلی عقب مانده است', 'نوشتن کاربر هیچ‌وقت تأیید نشده است'),
  evidence: [
    { ...inspect('snapshot-query-times', 'دو خواندن روی یک میزبان', 'نمونهٔ آغاز، پایگاه یکسان را با تصویر ثابت در خواندن دوم مقایسه می‌کند.', sample('lag', 'سن اضافهٔ خواندن جلسات موجود', 'ثانیه'), sample('destinationLag', 'سن خواندن تازه', 'ثانیه'), sample('stale', 'نتیجهٔ کهنه')), log: 'write=committed same_db session=open tx_snapshot=108; new_session tx_snapshot=129' },
    inspect('snapshot-users', 'پنجرهٔ قدیمی', 'پاسخ ممکن است سریع ولی نسبت به نوشتن تأییدشده کهنه باشد.', sample('latency', 'زمان پاسخ', 'ms'), sample('ratio', 'موفقیت به‌موقع و تازه')),
  ],
  actions: [
    action('close-old-read-transaction', 'تراکنش خواندن پنجره‌های باز را از نو آغاز کن', 'پیمایش ممتدِ قدیمی نوسازی می‌شود و خواندن بعدی تصویر تازه را می‌گیرد.', 5, { lag: 0, lagGrowth: 0 }, 2),
    action('redirect-all-open-windows', 'بازخوانی همهٔ پنجره‌ها را به مسیر تازه بفرست', 'هر عملیات تصویر تازه دارد. ۴۸ خواندن جدید به ۳۶ خواندن حاضر اضافه می‌شود.', 3, { diversion: 1 }, 2),
    action('increase-replication-bandwidth', 'ظرفیت همگام‌سازی را بالا ببر', 'همانندساز مسیر سرویس جداست. تصویر فعال تراکنش کاربر تغییر نمی‌کند.', 5, {}, 1),
  ],
  sourceIds: ['postgres-isolation'],
  eligible: 'هر بازخوانی متن در گروه پنجره‌های دارای خواندن قبلی.',
  good: 'خواندن تا ۹۰۰ میلی‌ثانیه با حداکثر یک ثانیه کهنگی.',
  report: {
    cause: 'تراکنش باز همان تصویر ابتدای خواندن را نگه می‌داشت. نوشتن و خواندن تازه روی همان پایگاه موفق بودند.',
    decisions: 'بازکردن تصویر جدید مقدار تازه را می‌دهد. اگر پیمایش باید در یک تصویر بماند، ازسرگیری یعنی بازسازی پیمایش.',
    restoration: 'روی همان میزبان تراکنش قدیمی و تازه را با شناسهٔ پیام مشابه مقایسه کن.',
    distinction: 'در عقب‌ماندگی نسخهٔ خواندنی، همگام کردن سرویس اثر دارد. اینجا روی یک نسخهٔ سالم، تصویر منطقی جلسه قدیمی است.',
    assumptions: 'عمر تصویر به شکل سن اضافه تقریب خورده است و تراکنش ردهٔ Repeatable Read فرض شده.',
    simulation: 'در شبیه‌سازی تو، بستن تراکنش سن اضافه را صفر می‌کند. فرستادن همهٔ خواندن‌ها به مسیر دوم از سقف ۷۰ عبور می‌کند.',
    question: 'در کدام جریان لازم است به درخواست سازگاری تصویرِ قدیمی حتی بعد از تازه شدن پایگاه احترام بگذاری؟',
  },
  acceptance: { evidenceId: 'snapshot-query-times', correctHypothesis: 'h1', strategies: [['close-old-read-transaction']], alternative: ['increase-replication-bandwidth'] },
})
