import { ActiveTab } from '../types/app';

const DEFAULT_TITLE = 'مشكاة — القرآن الكريم والتلاوات وأحكام التجويد والدروس';
const DEFAULT_DESC =
  'منصة قرآنية متكاملة تضم المصحف الشريف، التلاوات المصرية، موسوعة أحكام التجويد كاملة، دروس التفسير والفقه والسيرة، الفيديوهات، مكتبة الكتب، مواقيت الصلاة، ومُعدّ الخطب الذكي.';

interface SeoTabMeta {
  title: string;
  description: string;
}

const TAB_SEO_MAP: Partial<Record<ActiveTab, SeoTabMeta>> = {
  home: {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESC,
  },
  mushaf: {
    title: 'المصحف الشريف والتفسير الميسر — منصة مشكاة',
    description:
      'اقرأ المصحف الشريف كاملاً بخط واضح مريح للعين مع التفسير الميسر والبحث في الآيات وحفظ العلامات المرجعية ومشاركة الآيات.',
  },
  recitations: {
    title: 'التلاوات الصوتية وكبار مشايخ مصر — منصة مشكاة',
    description:
      'استمع إلى تلاوات خاشعة بصوت الحصري والمنشاوي وعبد الباسط ومحمد رفعت ومصطفى إسماعيل مع إذاعات القرآن الكريم المباشرة.',
  },
  seerah: {
    title: 'السيرة النبوية وقصص الأنبياء والصالحين — منصة مشكاة',
    description:
      'موسوعة متكاملة تضم السيرة النبوية كاملة من عام الفيل إلى الرفيق الأعلى، والغزوات الكبرى، وقصص الأنبياء الـ25، وسير الصالحين والصحابة مع ربط مباشر بآيات المصحف الشريف.',
  },
  seasons: {
    title: 'فضائل رجب وشعبان ورمضان الموثّقة — منصة مشكاة',
    description:
      'دليل موثّق لفضائل الأشهر المباركة وسننها مع التنبيه على الروايات الضعيفة وخطط عملية للثبات والاستعداد لرمضان.',
  },
  khutbah: {
    title: 'مُعدّ الخطب الذكي ومحقّق الأحاديث — منصة مشكاة',
    description:
      'أعدّ خطبة جمعة أو درساً موثقاً بالآيات والأحاديث الصحيحة، وعدّلها بالمحادثة والصوت والصور، وافحص صحة الروايات قبل المنبر.',
  },
  lessons: {
    title: 'الدروس الإسلامية وموسوعة أحكام القرآن والتجويد — مشكاة',
    description:
      'مكتبة ضخمة من دروس التجويد والتفسير والعقيدة والفقه والسيرة والحديث والأسرة مع موسوعة شاملة لجميع أحكام التجويد واختبارات تفاعلية.',
  },
  videos: {
    title: 'الفيديوهات القرآنية وتلاوات قبل النوم — منصة مشكاة',
    description:
      'تلاوات هادئة قبل النوم، روائع عمالقة التلاوة المصرية، خواطر التفسير، وقوائم تشغيل مختارة مع وضع الاستماع الهادئ.',
  },
  library: {
    title: 'المكتبة والكتب الجاهزة للتحميل المباشر — منصة مشكاة',
    description:
      'تحميل مباشر لكتب وملخصات الأربعين النووية وحصن المسلم والجزرية وتحفة الأطفال وخطط الختمة والتفسير الميسر.',
  },
  wellness: {
    title: 'زاد الصحة والمشروبات النبوية والقرآنية — منصة مشكاة',
    description:
      'وصفات ومشروبات طبيعية مستلهمة من الهدي النبوي والتراث القرآني كالعسل والزنجبيل والحبة السوداء مع ضوابط الاعتدال.',
  },
  tasbeeh: {
    title: 'السبحة الإلكترونية وأذكار حصن المسلم — منصة مشكاة',
    description:
      'سبحة ذكية بأهداف ومجموعات أذكار الصباح والمساء وبعد الصلاة والنوم والاستيقاظ مع حفظ العدد وتذكير بالصلاة على النبي ﷺ.',
  },
  prayers: {
    title: 'مواقيت الصلاة والقبلة وتنبيهات الأذان والأذكار — مشكاة',
    description:
      'مواقيت الصلاة الدقيقة حسب موقعك الجغرافي، بوصلة القبلة، تنبيهات الأذان، وتذكير صوتي هادئ بالصلاة على النبي ﷺ والأذكار.',
  },
  community: {
    title: 'الخواطر القرآنية ومجتمع القراء — منصة مشكاة',
    description:
      'شارك تدبراتك وفوائدك القرآنية والأدعية مع مجتمع مشكاة في بيئة هادئة ومنضبطة.',
  },
};

function upsertMeta(selector: string, attrs: Record<string, string>) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    document.head.appendChild(el);
  }
  Object.entries(attrs).forEach(([k, v]) => el!.setAttribute(k, v));
}

function upsertCanonical(url: string) {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

export function applyRouteSeo(tab: ActiveTab) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const meta = TAB_SEO_MAP[tab] || { title: DEFAULT_TITLE, description: DEFAULT_DESC };
  document.title = meta.title;

  const base = `${window.location.origin}${window.location.pathname}`;
  const canonicalUrl = tab && tab !== 'home' ? `${base}?tab=${encodeURIComponent(tab)}` : base;

  upsertMeta('meta[name="description"]', { name: 'description', content: meta.description });
  upsertMeta('meta[property="og:title"]', { property: 'og:title', content: meta.title });
  upsertMeta('meta[property="og:description"]', {
    property: 'og:description',
    content: meta.description,
  });
  upsertMeta('meta[property="og:url"]', { property: 'og:url', content: canonicalUrl });
  upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: meta.title });
  upsertMeta('meta[name="twitter:description"]', {
    name: 'twitter:description',
    content: meta.description,
  });
  upsertCanonical(canonicalUrl);
}
