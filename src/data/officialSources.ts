export interface OfficialSourceDocument {
  id: string;
  titleAr: string;
  titleEn: string;
  gazetteInfoAr: string;
  scopeStatus: 'core' | 'related_law6' | 'out_of_scope';
  scopeLabelAr: string;
  summaryAr: string;
  localPdfUrl?: string;
  officialPortalUrl: string;
}

export const OFFICIAL_SOURCES: OfficialSourceDocument[] = [
  {
    id: 'SRC-LAW6-2025',
    titleAr: 'قانون رقم 6 لسنة 2025 — الحوافز والتيسيرات الضريبية للمشروعات حتى 20 مليون جنيه',
    titleEn: 'Law No. 6 of 2025 — Simplified Tax Regime',
    gazetteInfoAr: 'الجريدة الرسمية · العدد 6 مكرر (و) في 12 فبراير 2025 · سارٍ من 1 مارس 2025 (المادة 16)',
    scopeStatus: 'core',
    scopeLabelAr: 'مرجع أساسي داخل النطاق',
    summaryAr:
      'ينظم شرائح الضريبة النسبية (0.4% إلى 1.5%)، الإعفاءات (المواد 7–9، 11)، الإقرارات والفحص كل 5 سنوات (المادة 12)، الاستبعاد والعدول (المادتان 4–5).',
    localPdfUrl: '/assets/aistudio/law_no.6.of_.2025__1__d3d0ea59.pdf',
    officialPortalUrl: 'https://www.eta.gov.eg/sites/default/files/2025-02/law_no.6.of_.2025.pdf',
  },
  {
    id: 'SRC-DECREE-420',
    titleAr: 'قرار وزير المالية رقم 420 لسنة 2025 — إجراءات تطبيق النظام الضريبي المبسط',
    titleEn: 'Ministerial Decree No. 420 of 2025 — Implementation Procedures',
    gazetteInfoAr: 'مصلحة الضرائب المصرية · إجراءات ونماذج النظام الضريبي المبسط',
    scopeStatus: 'core',
    scopeLabelAr: 'مرجع أساسي داخل النطاق',
    summaryAr:
      'يحدد نموذج طلب الاستفادة (1/10 طلبات) عبر القناة الإلكترونية والقائمة الحصرية للسجلات والدفاتر المبسطة الستة.',
    officialPortalUrl: 'https://portal.eta.gov.eg/ar/news/qrar-wzyr-almalyt-rqm-420-lsnt-2025',
  },
  {
    id: 'SRC-GUIDE-2025',
    titleAr: 'الدليل التعريفي لمبادرة الحوافز والتسهيلات الضريبية (الحزمة الأولى)',
    titleEn: 'Tax Incentives & Facilitation Guide (First Package v1)',
    gazetteInfoAr: 'مصلحة الضرائب المصرية · الإصدار الأول — فبراير 2025 (الصفحات 12–24 للقانون 6)',
    scopeStatus: 'core',
    scopeLabelAr: 'دليل إرشادي معتمد',
    summaryAr:
      'شرح مبسط لقواعد القانون 6 لسنة 2025، بدء التطبيق من 1/3/2025، آلية القيمة المضافة ربع السنوية، والتسوية السنوية للمرتبات في يناير.',
    localPdfUrl: '/assets/aistudio/the_tax_incentives_and_facilitation_guide.v1_29d18797.pdf',
    officialPortalUrl: 'https://portal.eta.gov.eg/ar/content/aladlt-altryfyt-lmbadrt-alhwafz-w-altshylat-aldrybyt',
  },
  {
    id: 'SRC-LAW149-2026',
    titleAr: 'قانون رقم 149 لسنة 2026 — تعديل قانون الضريبة على القيمة المضافة (67 لسنة 2016)',
    titleEn: 'Law No. 149 of 2026 — VAT Amendment (Law 6 Projects 3-Month Refund)',
    gazetteInfoAr: 'الجريدة الرسمية · العدد 30 مكرر (أ) في 28 يوليو 2026',
    scopeStatus: 'related_law6',
    scopeLabelAr: 'حكم مرتبط بمشروعات القانون 6',
    summaryAr:
      'المادة (30/ فقرة أولى – بند 3) تقرر رد الرصيد الدائن لمشروعات القانون 6 لسنة 2025 بعد مضي أكثر من 3 أشهر بدلاً من 4 فترات.',
    localPdfUrl: '/assets/aistudio/law.no_.149.of_.2026_30730fb8.pdf',
    officialPortalUrl: 'https://eta.gov.eg/sites/default/files/2026-08/law.no_.149.of_.2026.pdf',
  },
  {
    id: 'SRC-LAW150-2026',
    titleAr: 'قانون رقم 150 لسنة 2026 — تعديل قانون الإجراءات الضريبية الموحد (206 لسنة 2020)',
    titleEn: 'Law No. 150 of 2026 — Tax Procedures Amendment',
    gazetteInfoAr: 'الجريدة الرسمية · العدد 30 مكرر (أ) في 28 يوليو 2026',
    scopeStatus: 'related_law6',
    scopeLabelAr: 'حكم مؤكد لعدم الإخلال بالقانون 6',
    summaryAr:
      'المادة (38) تؤكد صراحة عدم الإخلال بأحكام القانون 6 لسنة 2025 بشأن الدفاتر المبسطة، وتنظم البطاقة الضريبية المؤقتة 8 أشهر (مادة 27 مكررًا).',
    localPdfUrl: '/assets/aistudio/law.no_.150.of_.2026_acc412ca.pdf',
    officialPortalUrl: 'https://eta.gov.eg/sites/default/files/2026-08/law.no_.150.of_.2026.pdf',
  },
  {
    id: 'SRC-LAW5-2025',
    titleAr: 'قانون رقم 5 لسنة 2025 — تسوية أوضاع بعض الممولين والمكلفين',
    titleEn: 'Law No. 5 of 2025 — Tax Dispute Settlement',
    gazetteInfoAr: 'الجريدة الرسمية · العدد 6 مكرر (و) في 12 فبراير 2025',
    scopeStatus: 'out_of_scope',
    scopeLabelAr: 'خارج نطاق النظام المبسط (للمراجعة)',
    summaryAr:
      'ينظم تسوية المنازعات والتسجيل دون محاسبة سابقة. أي استفسار بشأنه يُصنَّف خارج نطاق القانون 6 ويُحال للمختص.',
    localPdfUrl: '/assets/aistudio/law_no.5.of_.2025_0cdd8988.pdf',
    officialPortalUrl: 'https://www.eta.gov.eg/sites/default/files/2025-02/law_no.5.of_.2025.pdf',
  },
  {
    id: 'SRC-LAW7-2025',
    titleAr: 'قانون رقم 7 لسنة 2025 — تعديل بعض أحكام قانون الإجراءات الضريبية الموحد',
    titleEn: 'Law No. 7 of 2025 — Tax Procedures Amendment',
    gazetteInfoAr: 'الجريدة الرسمية · فبراير 2025',
    scopeStatus: 'out_of_scope',
    scopeLabelAr: 'خارج نطاق النظام المبسط',
    summaryAr:
      'ينظم سقف مقابل التأخير والتصالح في المخالفات الإجرائية دون مستحقات ضريبية — خارج النظام المبسط ويُحال للمختص.',
    officialPortalUrl: 'https://www.eta.gov.eg/sites/default/files/2025-02/law_no.7.of_.2025.pdf',
  },
  {
    id: 'SRC-LAW148-2026',
    titleAr: 'قانون رقم 148 لسنة 2026 — تعديل رسوم تنمية الموارد المالية للدولة (147 لسنة 1984)',
    titleEn: 'Law No. 148 of 2026 — State Development Fee Amendment',
    gazetteInfoAr: 'الجريدة الرسمية · العدد 30 مكرر (أ) في 28 يوليو 2026',
    scopeStatus: 'out_of_scope',
    scopeLabelAr: 'خارج نطاق النظام المبسط',
    summaryAr:
      'يعدل رسم مغادرة أراضي الجمهورية (100 جنيه) ورسم طن الأسمنت (35 جنيهًا) — خارج النظام المبسط ويُحال للمختص.',
    localPdfUrl: '/assets/aistudio/law.no_.148.of_.2026_745e247d.pdf',
    officialPortalUrl: 'https://eta.gov.eg/sites/default/files/2026-08/law.no_.148.of_.2026.pdf',
  },
  {
    id: 'SRC-LAW151-2026',
    titleAr: 'قانون رقم 151 لسنة 2026 — تعديل قانون الضريبة على الدخل (91 لسنة 2005)',
    titleEn: 'Law No. 151 of 2026 — Income Tax Law Amendment',
    gazetteInfoAr: 'الجريدة الرسمية · العدد 30 مكرر (أ) في 28 يوليو 2026',
    scopeStatus: 'out_of_scope',
    scopeLabelAr: 'خارج نطاق النظام المبسط',
    summaryAr:
      'ينظم ضريبة التصرفات العقارية والأرباح الرأسمالية والحوافز العامة في قانون 91/2005 — خارج نطاق القانون 6 ويُحال للمختص.',
    localPdfUrl: '/assets/aistudio/law.no_.151.of_.2026_08b56d57.pdf',
    officialPortalUrl: 'https://eta.gov.eg/sites/default/files/2026-08/law.no_.151.of_.2026.pdf',
  },
  {
    id: 'SRC-LAW152-2026',
    titleAr: 'قانون رقم 152 لسنة 2026 — تجديد العمل بقانون إنهاء المنازعات الضريبية (79 لسنة 2016)',
    titleEn: 'Law No. 152 of 2026 — Dispute Resolution Extension',
    gazetteInfoAr: 'الجريدة الرسمية · العدد 30 مكرر (أ) في 28 يوليو 2026 (حتى 31 ديسمبر 2026)',
    scopeStatus: 'out_of_scope',
    scopeLabelAr: 'خارج نطاق النظام المبسط',
    summaryAr:
      'يمدد عمل لجان إنهاء المنازعات الضريبية حتى 31 ديسمبر 2026 — خارج نطاق النظام المبسط ويُحال للمختص.',
    localPdfUrl: '/assets/aistudio/law.no_.152.of_.2026_259c0376.pdf',
    officialPortalUrl: 'https://eta.gov.eg/sites/default/files/2026-08/law.no_.152.of_.2026.pdf',
  },
  {
    id: 'SRC-LAW153-2026',
    titleAr: 'قانون رقم 153 لسنة 2026 — تعديل قانون ضريبة الدمغة (111 لسنة 1980)',
    titleEn: 'Law No. 153 of 2026 — Stamp Duty Law Amendment',
    gazetteInfoAr: 'الجريدة الرسمية · أغسطس 2026',
    scopeStatus: 'out_of_scope',
    scopeLabelAr: 'خارج نطاق النظام المبسط',
    summaryAr:
      'يعدل بعض أحكام قانون ضريبة الدمغة العام رقم 111 لسنة 1980 — خارج نطاق الإعفاءات الخاصة بالقانون 6 ويُحال للمختص.',
    officialPortalUrl: 'https://eta.gov.eg/sites/default/files/2026-08/law.no_.153.of_.2026.pdf',
  },
  {
    id: 'SRC-ETA-TEMP-CARD',
    titleAr: 'إعلان مصلحة الضرائب بشأن البطاقة الضريبية المؤقتة لمدة ثمانية أشهر',
    titleEn: 'ETA Announcement — 8-Month Temporary Tax Card',
    gazetteInfoAr: 'البوابة الرسمية لمصلحة الضرائب المصرية',
    scopeStatus: 'related_law6',
    scopeLabelAr: 'مرجع تأسيس مكمل (مادة 27 مكررًا)',
    summaryAr:
      'مساندة المستثمرين في سرعة إنهاء الإجراءات التأسيسية لمشروعاتهم عبر منح بطاقة ضريبية مؤقتة لمدة 8 أشهر وفق القانون 150 لسنة 2026.',
    officialPortalUrl:
      'https://portal.eta.gov.eg/ar/news/btaqat-drybyt-mwqtt-lmdt-8-ashhr-lmsandt-almstthmryn-fy-srt-anha-alajraat-altasysyt-lmshrwathm',
  },
  {
    id: 'SRC-ETA-WHITELIST',
    titleAr: 'إعلان مصلحة الضرائب بشأن القائمة البيضاء وكروت التميز الضريبي',
    titleEn: 'ETA Announcement — White List & Tax Excellence Cards',
    gazetteInfoAr: 'البوابة الرسمية لمصلحة الضرائب المصرية',
    scopeStatus: 'out_of_scope',
    scopeLabelAr: 'إعلان خارج قواعد التبسيط الحتمية',
    summaryAr:
      'تيسيرات القائمة البيضاء وكروت التميز الضريبي للممولين الملتزمين — تُحال استفساراتها التفصيلية للموظف المختص.',
    officialPortalUrl:
      'https://portal.eta.gov.eg/ar/news/ryys-mslht-aldrayb-tltqy-ada-aljmyt-almsryt-allbnanyt-lrjal-alamal',
  },
  {
    id: 'SRC-ETA-SME-FINANCE',
    titleAr: 'إعلان مصلحة الضرائب بشأن التمويل للمشروعات الصغيرة والمتوسطة',
    titleEn: 'ETA Announcement — SME Financing',
    gazetteInfoAr: 'البوابة الرسمية لمصلحة الضرائب المصرية',
    scopeStatus: 'out_of_scope',
    scopeLabelAr: 'مرجع تعريفي خارج النطاق الحتمي',
    summaryAr:
      'مبادرات التمويل الداعمة للمشروعات الصغيرة والمتوسطة بالتنسيق مع مصلحة الضرائب المصرية.',
    officialPortalUrl:
      'https://portal.eta.gov.eg/ar/news/lqa-ryys-mslht-aldrayb-almsryt-m-ghrft-altjart-alnmsawyt',
  },
  {
    id: 'SRC-ETA-ECLEARANCE',
    titleAr: 'إعلان مصلحة الضرائب بشأن المقاصة الإلكترونية وتسريع الخدمات',
    titleEn: 'ETA Announcement — Electronic Clearance & Service Acceleration',
    gazetteInfoAr: 'البوابة الرسمية لمصلحة الضرائب المصرية',
    scopeStatus: 'out_of_scope',
    scopeLabelAr: 'مرجع إجرائي عام',
    summaryAr:
      'إجراءات المقاصة الإلكترونية وتسريع الخدمات الضريبية عبر المنظومات الرقمية لمصلحة الضرائب.',
    officialPortalUrl:
      'https://portal.eta.gov.eg/ar/news/mwtmr-ljnt-aldrayb-waljmark-bghrft-altjart-alamrykyt',
  },
  {
    id: 'SRC-ETA-PORTAL',
    titleAr: 'الصفحة التعريفية للمبادرة والحزم التشريعية على موقع مصلحة الضرائب المصرية',
    titleEn: 'ETA Official Tax Incentives & Legislative Packages Portal',
    gazetteInfoAr: 'البوابة الرسمية لمصلحة الضرائب المصرية · نُشر في 23 نوفمبر 2026',
    scopeStatus: 'core',
    scopeLabelAr: 'البوابة الرسمية المعتمدة',
    summaryAr:
      'البوابة المركزية للأدلة التعريفية ومبادرة الحوافز والتسهيلات الضريبية على موقع مصلحة الضرائب المصرية.',
    officialPortalUrl:
      'https://portal.eta.gov.eg/ar/content/aladlt-altryfyt-lmbadrt-alhwafz-w-altshylat-aldrybyt',
  },
];
