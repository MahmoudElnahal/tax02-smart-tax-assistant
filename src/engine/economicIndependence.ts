import type {
  ActivitySplittingFacts,
  EconomicIndependenceMatrix,
} from './types.ts';

export function hasEconomicIndependenceSignals(
  text: string,
  split?: Partial<ActivitySplittingFacts> | null
): boolean {
  const regexHit =
    /(المخزون|مخزون|بضاعة|بضائع|انتقال\s*الملكية|ملكية\s*(?:البضاعة|المخزون)|تلف|التلف|سرقة|السرقة|عدم\s*البيع|بضاعة\s*راكدة|تقادم|التقادم|مخاطر|تسوية\s*حسابية|تسوية\s*مالية|تسويات\s*مالية|فاتورة\s*لاحقة|توقيت\s*لاحق|تحويلات\s*بنكية|تحويل\s*بنكي|تحديد\s*الأسعار|تسعير|مرتجعات|المرتجعات|استقلال\s*العملاء|مخازن|مخزن|مستودع|موظفي\s*شركة|موظفين\s*مشتركين|الاستقلال\s*الاقتصادي|الاستقلال\s*التشغيلي|الاستقلال\s*القانوني|inventory|consignment|ownership\s*transfer|obsolescence|theft|bank\s*transfer|settlement\s*invoice|returns\s*risk|pricing\s*authority)/i.test(
      text
    );

  if (regexHit) return true;
  if (!split) return false;

  return Boolean(
    split.inventoryOwnershipTransferTiming ||
      split.riskBearer ||
      split.invoiceNature ||
      split.hasBankTransfersBetweenEntities !== null &&
        split.hasBankTransfersBetweenEntities !== undefined ||
      split.hasIndependentPricing !== null && split.hasIndependentPricing !== undefined ||
      split.returnsRiskBearer ||
      split.hasIndependentCustomers !== null && split.hasIndependentCustomers !== undefined ||
      split.usesOtherCompanyWarehouse !== null && split.usesOtherCompanyWarehouse !== undefined ||
      split.usesOtherCompanyEmployees !== null && split.usesOtherCompanyEmployees !== undefined
  );
}

export function extractEconomicIndependenceFacts(
  text: string
): Partial<ActivitySplittingFacts> {
  const t = text.toLowerCase();
  const patch: Partial<ActivitySplittingFacts> = {};

  // 1. Inventory ownership transfer timing (Rule 2)
  if (
    /(تنتقل\s*الملكية\s*(?:عند|وقت)\s*البيع|عند\s*البيع\s*للغير|بالأمانة|تحت\s*التصريف|consignment|upon\s*sale)/i.test(
      t
    )
  ) {
    patch.inventoryOwnershipTransferTiming = 'upon_sale';
  } else if (
    /(تنتقل\s*الملكية\s*(?:عند|وقت)\s*(?:التسليم|الاستلام|الشراء)|بيع\s*قطعي|ملكية\s*كاملة\s*عند\s*الاستلام|upon\s*delivery)/i.test(
      t
    )
  ) {
    patch.inventoryOwnershipTransferTiming = 'upon_delivery';
  } else if (
    /(فاتورة\s*(?:في\s*)?توقيت\s*لاحق|تسوية\s*لاحقة|تسوية\s*حسابية|إصدار\s*فواتير\s*لاحقًا|deferred\s*settlement)/i.test(
      t
    )
  ) {
    patch.inventoryOwnershipTransferTiming = 'deferred_settlement';
  } else if (/(المخزون|مخزون|بضاعة|بضائع|انتقال\s*الملكية|ملكية\s*البضاعة)/i.test(t)) {
    patch.inventoryOwnershipTransferTiming = 'unclear';
  }

  // 2. Risk bearer: damage, theft, non-sale, obsolescence (Rule 3)
  if (
    /(تتحمل\s*الشركة\s*(?:الأصلية|الأولى|الأخرى|الموردة)\s*(?:مخاطر|التلف|السرقة|عدم\s*البيع|التقادم)|الشركة\s*(?:الأخرى|الأولى|الموردة|الأصلية)\s*تتحمل|على\s*عاتق\s*(?:المورد|الشركة\s*(?:الأولى|الأخرى))|المخاطر\s*على\s*(?:المورد|الشركة\s*(?:الأولى|الأخرى))|origin\s*company\s*bears)/i.test(
      t
    )
  ) {
    patch.riskBearer = 'origin_company';
  } else if (
    /(تتحمل\s*(?:الكيان|الشركة\s*الثانية|شركتي|المنشأة)\s*(?:مخاطر|التلف|السرقة|عدم\s*البيع|التقادم)|أتحمل\s*(?:كافة\s*)?مخاطر|entity\s*bears\s*(?:damage|theft|obsolescence))/i.test(
      t
    )
  ) {
    patch.riskBearer = 'entity_itself';
  } else if (/(التلف|السرقة|عدم\s*البيع|التقادم|مخاطر\s*المخزون)/i.test(t)) {
    patch.riskBearer = 'shared_or_unclear';
  }

  // 3. Invoice nature vs accounting settlement / deferred timing (Rule 4)
  if (
    /(تسوية\s*حسابية|مجرد\s*تسوية|فواتير\s*تسوية|لأغراض\s*التسوية|accounting\s*settlement)/i.test(
      t
    )
  ) {
    patch.invoiceNature = 'accounting_settlement';
  } else if (
    /(فواتير\s*(?:في\s*)?توقيت\s*لاحق|تصدر\s*(?:الفاتورة|الفواتير)\s*لاحقًا|تجميع\s*فواتير|بعد\s*البيع\s*تصدر|deferred\s*invoic)/i.test(
      t
    )
  ) {
    patch.invoiceNature = 'deferred_batch';
  } else if (/(فاتورة\s*بيع\s*فعلي|فواتير\s*بيع\s*فعلية\s*فورية|actual\s*sale\s*invoice)/i.test(t)) {
    patch.invoiceNature = 'actual_sale';
  } else if (/(فواتير|فاتورة)/i.test(t)) {
    patch.invoiceNature = 'unclear';
  }

  // 4. Bank transfers (Rule 7)
  if (/(تحويلات\s*بنكية|تحويل\s*بنكي|سداد\s*بنكي|bank\s*transfer)/i.test(t)) {
    patch.hasBankTransfersBetweenEntities = true;
  }

  // 5. Pricing, returns, customers (Rule 5)
  if (/(تحدد\s*(?:الأسعار|السعر)\s*بنفسها|تسعير\s*مستقل|حرية\s*التسعير|independent\s*pricing)/i.test(t)) {
    patch.hasIndependentPricing = true;
  } else if (
    /(تلتزم\s*بأسعار|الأسعار\s*تحددها\s*الشركة|نفس\s*قائمة\s*الأسعار|لا\s*تملك\s*تحديد\s*السعر|fixed\s*pricing\s*by\s*parent)/i.test(
      t
    )
  ) {
    patch.hasIndependentPricing = false;
  }

  if (
    /(ترجع\s*البضاعة|تحمل\s*الشركة\s*(?:الأصلية|الأولى|الأخرى|الموردة)\s*(?:للمرتجعات|المرتجع)|مرتجعات\s*على\s*(?:المورد|الشركة\s*(?:الأولى|الأخرى))|returns\s*to\s*origin)/i.test(
      t
    )
  ) {
    patch.returnsRiskBearer = 'origin_company';
  } else if (/(تتحمل\s*(?:المنشأة|الشركة\s*الثانية|شركتي)\s*(?:المرتجعات|المرتجع)|يتحمل\s*المرتجعات\s*بنفسه)/i.test(t)) {
    patch.returnsRiskBearer = 'entity_itself';
  }

  if (/(عملاء\s*مستقلين|قاعدة\s*عملاء\s*مستقلة|عملائي\s*الخاصين|independent\s*customers)/i.test(t)) {
    patch.hasIndependentCustomers = true;
  } else if (/(نفس\s*العملاء|عملاء\s*الشركة\s*(?:الأخرى|الأولى)|تحويل\s*عملاء|same\s*customers)/i.test(t)) {
    patch.hasIndependentCustomers = false;
  }

  // 6. Warehouses & employees of another company (Rule 8)
  if (/(مخازن\s*(?:شركة\s*أخرى|الشركة\s*(?:الأخرى|الأولى|الأصلية|الموردة))|نفس\s*المخازن|مخزن\s*مشترك|مخزن\s*الشركة\s*(?:الأخرى|الأولى)|استخدام\s*مخازن|shared\s*warehouse)/i.test(t)) {
    patch.usesOtherCompanyWarehouse = true;
  }
  if (/(موظفي\s*(?:شركة\s*أخرى|الشركة\s*(?:الأخرى|الأولى|الأصلية|الموردة))|موظفين\s*مشتركين|عمالة\s*الشركة\s*(?:الأخرى|الأولى)|نفس\s*الموظفين|shared\s*employees)/i.test(t)) {
    patch.usesOtherCompanyEmployees = true;
  }

  return patch;
}

export function buildEconomicIndependenceMatrix(params: {
  prevSplit?: ActivitySplittingFacts | null;
  currentSplit: ActivitySplittingFacts;
}): EconomicIndependenceMatrix {
  const { prevSplit, currentSplit } = params;

  // Rule 1: 3-Axis Distinction
  const threeAxisDistinctionAr = {
    apparentLegalAr:
      'الاستقلال القانوني الظاهري: يتعلق بوجود كيان قانوني مستقل (سجل تجاري أو بطاقة ضريبية أو عقد تأسيس أو فواتير باسم الشركة)، وهو مظهر شكلي لا يكفي بمفرده لإثبات الاستقلال الاقتصادي الفعلي.',
    operationalAr:
      'الاستقلال التشغيلي: يتعلق بكيفية إدارة النشاط يوميًا (المخازن، الموظفين، النقل، التوريد، واستخدام الموارد)، واشتراك أو استخدام موارد شركة أخرى في هذا المحور لا يُعد دليلًا قاطعًا على تجزئة النشاط ولا يغني عن فحص الجوهر الاقتصادي.',
    economicAr:
      'الاستقلال الاقتصادي: يتعلق بتحمل المخاطر الاقتصادية الحقيقية (انتقال ملكية المخزون فعليًا، تحمل مخاطر التلف والسرقة وعدم البيع والتقادم والمرتجعات، حرية التسعير، واستقلال قاعدة العملاء والربح والخسارة). لا يُفترض أن تحقق أي محور من المحاور الثلاثة يثبت المحورين الآخرين تلقائيًا.',
  };

  const threeAxisDistinctionEn = {
    apparentLegalEn:
      'Apparent Legal Independence: Formal separate entity status (commercial registration, tax file, incorporation docs, invoices). Does NOT automatically prove economic independence.',
    operationalEn:
      'Operational Independence: Day-to-day execution (warehouses, staff, transport, suppliers). Sharing or using another company’s warehouse/staff is NOT conclusive proof of splitting.',
    economicEn:
      'Economic Independence: Real bearing of economic risks and rewards (effective inventory ownership transfer, bearing damage/theft/non-sale/obsolescence/returns risks, pricing authority, and independent customer base). None of the three axes automatically proves the others.',
  };

  // Rule 2: Inventory ownership transfer timing
  let ownershipTransferTimingAr =
    'توقيت انتقال ملكية البضائع غير محدد حاليًا بالوقائع المتاحة؛ ويلزم فحص عقود التوريد أو البيع وأذون الصرف والاستلام وشروط الاحتفاظ بالملكية لتحديد ما إذا كانت الملكية تنتقل عند التسليم الفعلي أم تبقى للمورد حتى تمام البيع للغير أو التسوية.';
  let ownershipTransferTimingEn =
    'Timing of inventory ownership transfer is currently unresolved; supply contracts, delivery notes, and retention-of-title clauses must be reviewed to determine whether title transfers upon delivery or only upon resale/settlement.';

  if (currentSplit.inventoryOwnershipTransferTiming === 'upon_delivery') {
    ownershipTransferTimingAr =
      'وفق الوقائع المذكورة، تنتقل ملكية البضائع عند التسليم الفعلي للمشروع؛ غير أن إثبات الانتقال الفعلي يظل مقترنًا بمطابقة عقود التوريد وأذون التسليم والقبول ومقارنة ذلك بمن يتحمل مخاطر الهلاك والركود بعد التسليم.';
    ownershipTransferTimingEn =
      'Stated facts indicate ownership transfers upon physical delivery, subject to verifying supply contracts, delivery receipts, and actual post-delivery risk allocation.';
  } else if (currentSplit.inventoryOwnershipTransferTiming === 'upon_sale') {
    ownershipTransferTimingAr =
      'وفق الوقائع المذكورة، يظل انتقال ملكية البضاعة معلقًا حتى واقعة البيع للغير (أو بنظام الأمانة/التصريف)، مما يعني أن المخزون يظل مملوكًا للشركة الأخرى أثناء وجوده بالمخازن، وهو ما يستوجب فحص حقيقة العلاقة التعاقدية (وكالة/عمولة أم بيع مستقل).';
    ownershipTransferTimingEn =
      'Stated facts indicate title remains with the originating company until resale to third parties (consignment/agency pattern), requiring examination of true contractual substance.';
  } else if (currentSplit.inventoryOwnershipTransferTiming === 'deferred_settlement') {
    ownershipTransferTimingAr =
      'تشير الوقائع إلى ارتباط انتقال الملكية أو تحرير فواتيرها بتوقيت لاحق أو تسوية حسابية بين الشركتين، ما يُبقي لحظة انتقال الملكية محل فحص ولا يسمح بالجزم بانتقال الملكية الفوري بمجرد حركة البضاعة.';
    ownershipTransferTimingEn =
      'Stated facts link ownership transfer or invoicing to deferred settlement between the two companies, leaving effective transfer timing open for documentary examination.';
  }

  // Rule 3: Risk allocation (damage, theft, non-sale, obsolescence)
  let riskAnalysisAr =
    'لم تتضح بعد الوقائع التفصيلية حول الطرف المتحمل لمخاطر التلف والسرقة وعدم البيع والتقادم؛ وتُعد هذه المخاطر الأربعة المعيار الجوهري لتمييز التاجر المستقل اقتصاديًا عن التابع أو الوسيط الصوري.';
  let riskAnalysisEn =
    'Facts regarding who bears risks of damage, theft, non-sale, and obsolescence are not yet specified; allocating these four risks is central to assessing genuine economic independence.';

  if (currentSplit.riskBearer === 'entity_itself') {
    riskAnalysisAr =
      'وفق المصرح به، تتحمل المنشأة محل التقييم مخاطر التلف والسرقة وعدم البيع والتقادم، وهو مؤشر داعم للاستقلال الاقتصادي شريطة ثبوت تحمله فعليًا في الدفاتر والتسويات دون استرداد أو تعويض مقنّع من الشركة الأخرى.';
    riskAnalysisEn =
      'Per stated facts, the entity bears damage, theft, non-sale, and obsolescence risks—supporting economic independence if reflected in actual accounting without hidden reimbursement.';
  } else if (currentSplit.riskBearer === 'origin_company') {
    riskAnalysisAr =
      'وفق المصرح به، تتحمل الشركة الأخرى (أو الموردة) مخاطر التلف أو السرقة أو عدم البيع أو التقادم؛ وهذا يستدعي فحصًا دقيقًا لأن بقاء مخاطر المخزون على الشركة الأولى يضعف قرينة انتقال الملكية الاقتصادية حتى لو صدرت فواتير ظاهرية.';
    riskAnalysisEn =
      'Per stated facts, the other/originating company bears damage, theft, non-sale, or obsolescence risks; this warrants heightened examination as retained inventory risk undermines substantive economic transfer.';
  } else if (currentSplit.riskBearer === 'shared_or_unclear') {
    riskAnalysisAr =
      'أشير إلى مسائل تتعلق بمخاطر التلف أو السرقة أو عدم البيع أو التقادم دون حسم واضح للطرف المتحمل لكل خطر منها على نحو نهائي، لذا يلزم استيضاح نصوص التعاقد والممارسة الفعلية عند حدوث هلاك أو بضاعة راكدة.';
    riskAnalysisEn =
      'Inventory risks (damage, theft, non-sale, obsolescence) were raised without clear allocation; contractual terms and actual loss treatment require clarification.';
  }

  // Rule 4 & Rule 7: Invoice nature vs settlement + Bank transfers non-conclusive
  let invoiceAndSettlementNatureAr =
    'الفواتير والتحويلات البنكية بين الشركتين لا تُعد دليلًا قاطعًا على الاستقلال الاقتصادي بمفردها؛ إذ يلزم التمييز بين الفاتورة الصادرة لإثبات بيع فعلي نافذ للمخاطر، وبين الفاتورة الصادرة كأداة تسوية حسابية أو في توقيت لاحق، دون افتراض طبيعة أي فاتورة قبل فحص أصل المعاملة.';
  let invoiceAndSettlementNatureEn =
    'Invoices and bank transfers between the two companies are NOT conclusive proof of economic independence; actual-sale invoices must be distinguished from accounting-settlement or deferred invoices without assumption.';

  if (currentSplit.invoiceNature === 'accounting_settlement') {
    invoiceAndSettlementNatureAr =
      'الوقائع تشير إلى وجود فواتير أو قيود بصورة «تسوية حسابية» بين الشركتين. لا يجوز اعتبار هذه الفواتير أو ما يرافقها من تحويلات بنكية دليلًا على بيع مستقل أو على تجزئة مقصودة قبل فحص طبيعة التسوية، والتوقيت الفعلي للعملية، ومطابقتها لحركة البضائع والمخاطر.';
    invoiceAndSettlementNatureEn =
      'Facts indicate accounting-settlement invoicing between the entities. Neither settlement invoices nor bank transfers prove actual independent transfer or unlawful splitting without inspecting underlying substance.';
  } else if (currentSplit.invoiceNature === 'deferred_batch') {
    invoiceAndSettlementNatureAr =
      'الوقائع تشير إلى إصدار الفواتير في توقيت لاحق (بعد التسليم أو عند التصريف/التسوية)؛ وهذا النمط يستوجب التمييز الدقيق بين الفاتورة المثبتة لبيع فعلي مكتمل الأركان وبين التسوية المحاسبية اللاحقة، ولا تُعد الفواتير أو التحويلات البنكية دليلًا قاطعًا على الاستقلال الاقتصادي.';
    invoiceAndSettlementNatureEn =
      'Facts indicate deferred invoicing (subsequent to delivery/resale), requiring careful distinction between true sale and post-hoc accounting settlement; invoices and bank transfers are not conclusive proof.';
  } else if (currentSplit.invoiceNature === 'actual_sale') {
    invoiceAndSettlementNatureAr =
      'المصرح به أن الفواتير تصدر عن عمليات بيع فعلية، ومع ذلك لا تُعد الفواتير أو التحويلات البنكية دليلًا قاطعًا على الاستقلال الاقتصادي بمفردها دون فحص تزامنها مع التسليم وانتقال المخاطر وعدم وجود تسويات عكسية.';
    invoiceAndSettlementNatureEn =
      'Invoices are described as actual sales; however, invoices and bank transfers alone are not conclusive proof of economic independence without verifying risk transfer and delivery timing.';
  }

  // Rule 5: Commercial chain relationship (ownership <-> pricing <-> returns <-> customers)
  const chainPartsAr: string[] = [];
  if (currentSplit.hasIndependentPricing === true) {
    chainPartsAr.push('استقلال تحديد الأسعار يدعم مبدئيًا تحمل المنشأة لمخاطر الهامش التجاري');
  } else if (currentSplit.hasIndependentPricing === false) {
    chainPartsAr.push('تقييد التسعير أو تحديده من الشركة الأخرى يستوجب الفحص لارتباطه بغياب المخاطرة التجارية المستقلة');
  } else {
    chainPartsAr.push('لم يتحدد بعد من يملك قرار تحديد الأسعار النهائية للعملاء');
  }

  if (currentSplit.returnsRiskBearer === 'entity_itself') {
    chainPartsAr.push('تحمل المنشأة لمخاطر المرتجعات يتسق مع ملكيتها الفعلية للمخزون');
  } else if (currentSplit.returnsRiskBearer === 'origin_company') {
    chainPartsAr.push('إرجاع البضائع غير المباعة أو تحمل الشركة الأخرى للمرتجعات يثير تساؤلًا حول مدى انتقال ملكية المخزون فعليًا');
  } else {
    chainPartsAr.push('لم يُحسم الطرف المتحمل لتكلفة المرتجعات');
  }

  if (currentSplit.hasIndependentCustomers === true) {
    chainPartsAr.push('وجود قاعدة عملاء مستقلة يعزز الاستقلال الاقتصادي والانفصال عن النشاط القائم');
  } else if (currentSplit.hasIndependentCustomers === false) {
    chainPartsAr.push('التعامل مع نفس قاعدة العملاء يستدعي الفحص التكميلي ولا يُدين بذاته إذا ثبتت الملكية والمخاطرة المستقلة');
  } else {
    chainPartsAr.push('لم تتضح درجة استقلال قاعدة العملاء بين الشركتين');
  }

  const commercialChainRelationAr = `الترابط التجاري بين العناصر الأربعة (ملكية المخزون ← التسعير ← المرتجعات ← العملاء): ${chainPartsAr.join('؛ ')}.`;
  const commercialChainRelationEn =
    'Commercial linkage (Inventory Ownership ↔ Pricing Authority ↔ Returns Allocation ↔ Customer Independence): assessed together rather than in isolation.';

  // 5 Required Explicit Comparison Arrays
  // A. Supporting Independence (الوقائع التي تدعم الاستقلال)
  const supportingIndependenceAr: string[] = [];
  const supportingIndependenceEn: string[] = [];

  if (currentSplit.hasSeparateCommercialReg === true) {
    supportingIndependenceAr.push('وجود سجل تجاري مستقل (يدعم الاستقلال القانوني الظاهري فقط ولا يغني عن الفحص الاقتصادي).');
    supportingIndependenceEn.push('Separate commercial registration (supports apparent legal independence only).');
  }
  if (currentSplit.hasSeparateTaxFile === true) {
    supportingIndependenceAr.push('وجود ملف ضريبي مستقل (مظهر قانوني شكلي داعم للاستقلال الظاهري).');
    supportingIndependenceEn.push('Separate tax file (formal legal appearance).');
  }
  if (currentSplit.hasSeparateAccountsOrInvoices === true) {
    supportingIndependenceAr.push('إمساك حسابات وإصدار فواتير منفصلة (تُؤخذ كقرينة أولية غير قاطعة للاستقلال الاقتصادي).');
    supportingIndependenceEn.push('Separate accounts and invoices (non-conclusive supporting indicator).');
  }
  if (currentSplit.hasBankTransfersBetweenEntities === true) {
    supportingIndependenceAr.push('وجود تحويلات بنكية موثقة بين الشركتين (مؤشر مالي قابل للفحص وليس دليلًا قاطعًا على الاستقلال الاقتصادي).');
    supportingIndependenceEn.push('Documented bank transfers between entities (non-conclusive indicator).');
  }
  if (currentSplit.inventoryOwnershipTransferTiming === 'upon_delivery') {
    supportingIndependenceAr.push('انتقال ملكية البضائع عند التسليم الفعلي للمشروع.');
    supportingIndependenceEn.push('Inventory ownership transferring upon physical delivery.');
  }
  if (currentSplit.riskBearer === 'entity_itself') {
    supportingIndependenceAr.push('تحمل المنشأة فعليًا لمخاطر التلف والسرقة وعدم البيع والتقادم.');
    supportingIndependenceEn.push('Entity bearing damage, theft, non-sale, and obsolescence risks.');
  }
  if (currentSplit.hasIndependentPricing === true) {
    supportingIndependenceAr.push('استقلال المنشأة في تحديد أسعار البيع للعملاء.');
    supportingIndependenceEn.push('Independent pricing authority.');
  }
  if (currentSplit.returnsRiskBearer === 'entity_itself') {
    supportingIndependenceAr.push('تحمل المنشأة لمخاطر وتكلفة المرتجعات.');
    supportingIndependenceEn.push('Entity bearing returns risk.');
  }
  if (currentSplit.hasIndependentCustomers === true) {
    supportingIndependenceAr.push('وجود عملاء مستقلين للمشروع.');
    supportingIndependenceEn.push('Independent customer base.');
  }
  if (currentSplit.separateManagementOrDecision === true) {
    supportingIndependenceAr.push('استقلال الإدارة الفعلية واتخاذ القرار التجاري.');
    supportingIndependenceEn.push('Independent operational management.');
  }
  if (currentSplit.economicJustificationClaimed) {
    supportingIndependenceAr.push(`طرح مبرر اقتصادي لتعدد الكيانات (${currentSplit.economicJustificationClaimed}).`);
    supportingIndependenceEn.push(`Claimed economic rationale (${currentSplit.economicJustificationClaimed}).`);
  }
  if (supportingIndependenceAr.length === 0) {
    supportingIndependenceAr.push('لم ترد بعد وقائع مادية مؤكدة تثبت الاستقلال الاقتصادي الكامل (تظل الجوانب الشكلية منفصلة عن التحقق الفعلي).');
    supportingIndependenceEn.push('No confirmed substantive economic independence facts have been established yet.');
  }

  // B. Requiring Examination (الوقائع التي تستدعي الفحص)
  const requiringExaminationAr: string[] = [];
  const requiringExaminationEn: string[] = [];

  if (
    currentSplit.inventoryOwnershipTransferTiming === 'upon_sale' ||
    currentSplit.inventoryOwnershipTransferTiming === 'deferred_settlement' ||
    currentSplit.inventoryOwnershipTransferTiming === 'unclear'
  ) {
    requiringExaminationAr.push('توقيت انتقال ملكية المخزون (احتمال بقاء الملكية للشركة الأخرى أو ارتباطها بتسوية لاحقة).');
    requiringExaminationEn.push('Timing of inventory ownership transfer (possible retention until resale/settlement).');
  }
  if (
    currentSplit.riskBearer === 'origin_company' ||
    currentSplit.riskBearer === 'shared_or_unclear'
  ) {
    requiringExaminationAr.push('تحمل الشركة الأخرى لمخاطر التلف والسرقة وعدم البيع والتقادم (أو عدم وضوح توزيعها).');
    requiringExaminationEn.push('Originating company bearing (or unclear) damage, theft, non-sale, and obsolescence risks.');
  }
  if (
    currentSplit.invoiceNature === 'accounting_settlement' ||
    currentSplit.invoiceNature === 'deferred_batch' ||
    currentSplit.invoiceNature === 'unclear'
  ) {
    requiringExaminationAr.push('طبيعة الفواتير والتحويلات المالية (التمييز بين البيع الفعلي والتسوية الحسابية أو الفوترة اللاحقة دون اعتبارها دليلًا قاطعًا على الاستقلال).');
    requiringExaminationEn.push('Nature of invoices/transfers (distinguishing actual sales from accounting settlements or deferred invoicing).');
  }
  if (currentSplit.hasIndependentPricing === false) {
    requiringExaminationAr.push('تحديد الأسعار من قِبل الشركة الأخرى بدلًا من المنشأة.');
    requiringExaminationEn.push('Pricing dictated by the other company.');
  }
  if (currentSplit.returnsRiskBearer === 'origin_company') {
    requiringExaminationAr.push('إرجاع البضائع غير المباعة أو تحمل الشركة الأخرى لمخاطر المرتجعات.');
    requiringExaminationEn.push('Returns borne by the originating company.');
  }
  if (currentSplit.hasIndependentCustomers === false) {
    requiringExaminationAr.push('اشتراك قاعدة العملاء مع الشركة الأخرى.');
    requiringExaminationEn.push('Shared customer base with the other company.');
  }
  if (currentSplit.usesOtherCompanyWarehouse === true) {
    requiringExaminationAr.push('استخدام مخازن شركة أخرى (يستوجب الفحص لمعرفة المقابل والحيازة، لكنه لا يُعد دليلًا قاطعًا على تجزئة النشاط بمفرده).');
    requiringExaminationEn.push('Using another company’s warehouse (requires review, NOT conclusive proof of splitting on its own).');
  }
  if (currentSplit.usesOtherCompanyEmployees === true) {
    requiringExaminationAr.push('الاستعانة بموظفي شركة أخرى (يستدعي فحص عقود الخدمة/التكلفة، ولا يُعد دليلًا قاطعًا على تجزئة النشاط بمفرده).');
    requiringExaminationEn.push('Using another company’s employees (requires review, NOT conclusive proof of splitting on its own).');
  }
  if (currentSplit.hasFamilyRelationship) {
    requiringExaminationAr.push('وجود علاقة أسرية أو قرابة (تستلزم النظر في السياق الكلي دون اعتبارها دليلًا قاطعًا على التجزئة).');
    requiringExaminationEn.push('Family relationship (contextual only, NOT conclusive proof of splitting).');
  }
  if (currentSplit.hasSharedSuppliers || currentSplit.hasSharedTransport) {
    requiringExaminationAr.push('الاشتراك في الموردين أو وسائل النقل (قرينة تشغيلية تُفحص ضمن السياق وليست دليلًا حاسمًا).');
    requiringExaminationEn.push('Shared suppliers or transport (contextual operational factor, non-conclusive).');
  }
  if (requiringExaminationAr.length === 0) {
    requiringExaminationAr.push('فحص عقود التوريد والتسليم والتسويات الفعلية للتحقق من الجوهر الاقتصادي إلى جانب المظهر القانوني.');
    requiringExaminationEn.push('Reviewing supply contracts, delivery terms, and settlements for economic substance.');
  }

  // C. Rule 6: Explicit Comparison with Previous Facts & Impact of New Facts
  const prevHasAnySplitFacts = Boolean(
    prevSplit &&
      (prevSplit.hasFamilyRelationship !== null ||
        prevSplit.hasSeparateCommercialReg !== null ||
        prevSplit.hasSeparateAccountsOrInvoices !== null ||
        prevSplit.hasSharedSuppliers !== null ||
        prevSplit.hasSharedTransport !== null ||
        prevSplit.inventoryOwnershipTransferTiming ||
        prevSplit.riskBearer ||
        prevSplit.invoiceNature ||
        prevSplit.hasBankTransfersBetweenEntities !== null ||
        prevSplit.usesOtherCompanyWarehouse !== null ||
        prevSplit.usesOtherCompanyEmployees !== null)
  );

  let impactOfNewFactsAr = '';
  let impactOfNewFactsEn = '';

  if (!prevHasAnySplitFacts) {
    impactOfNewFactsAr =
      'لا توجد وقائع سابقة مسجلة في هذه الحالة قبل هذه الرسالة؛ لذا يبدأ التحليل من الوقائع الواردة الآن مع إثبات أنها تُظهر تداخلًا أو غموضًا في المحور الاقتصادي والتشغيلي يستوجب الفحص دون الجزم بتحقق التجزئة، مع بقاء عبء الإثبات على المصلحة.';
    impactOfNewFactsEn =
      'No prior splitting facts were recorded for this case prior to this turn; assessment starts from current facts while preserving ETA’s statutory burden of proof.';
  } else {
    const newSignalsAr: string[] = [];
    if (!prevSplit?.inventoryOwnershipTransferTiming && currentSplit.inventoryOwnershipTransferTiming) {
      newSignalsAr.push('توضيح حول توقيت انتقال ملكية المخزون');
    }
    if (!prevSplit?.riskBearer && currentSplit.riskBearer) {
      newSignalsAr.push('بيان حول الطرف المتحمل لمخاطر التلف/السرقة/عدم البيع/التقادم');
    }
    if (!prevSplit?.invoiceNature && currentSplit.invoiceNature) {
      newSignalsAr.push('تفصيل طبيعة الفواتير أو التسويات المالية');
    }
    if (
      prevSplit?.hasBankTransfersBetweenEntities == null &&
      currentSplit.hasBankTransfersBetweenEntities === true
    ) {
      newSignalsAr.push('إشارة إلى تحويلات بنكية بين الشركتين');
    }
    if (prevSplit?.usesOtherCompanyWarehouse == null && currentSplit.usesOtherCompanyWarehouse === true) {
      newSignalsAr.push('استخدام مخازن الشركة الأخرى');
    }
    if (prevSplit?.usesOtherCompanyEmployees == null && currentSplit.usesOtherCompanyEmployees === true) {
      newSignalsAr.push('الاستعانة بموظفي الشركة الأخرى');
    }
    if (prevSplit?.hasIndependentPricing == null && currentSplit.hasIndependentPricing !== null) {
      newSignalsAr.push('بيانات حول تحديد الأسعار');
    }
    if (!prevSplit?.returnsRiskBearer && currentSplit.returnsRiskBearer) {
      newSignalsAr.push('بيانات حول تحمل المرتجعات');
    }

    const addsEconomicVulnerability =
      currentSplit.riskBearer === 'origin_company' ||
      currentSplit.invoiceNature === 'accounting_settlement' ||
      currentSplit.invoiceNature === 'deferred_batch' ||
      currentSplit.inventoryOwnershipTransferTiming === 'upon_sale' ||
      currentSplit.inventoryOwnershipTransferTiming === 'deferred_settlement' ||
      currentSplit.returnsRiskBearer === 'origin_company' ||
      currentSplit.hasIndependentPricing === false;

    const addsIndependenceSupport =
      currentSplit.riskBearer === 'entity_itself' &&
      currentSplit.inventoryOwnershipTransferTiming === 'upon_delivery' &&
      currentSplit.hasIndependentPricing === true;

    const addedListText =
      newSignalsAr.length > 0 ? newSignalsAr.join('، ') : 'تفاصيل اقتصادية وتشغيلية إضافية';

    if (addsEconomicVulnerability) {
      impactOfNewFactsAr = `مقارنة بالوقائع السابقة (التي اقتصرت على المعطيات الأولية دون تفاصيل المخاطر والملكية): أضافت الرسالة الحالية (${addedListText}). أثر ذلك في التقييم أنه نقل الحالة من مجرد اشتراك ظاهري/تشغيلي إلى وجود نقاط جوهرية في المحور الاقتصادي (انتقال الملكية أو المخاطر أو طبيعة التسوية) تستدعي فحصًا مستنديًا أعمق، غير أنها لا تقلب النتيجة إلى إدانة آلية ولا تنقل عبء الإثبات من المصلحة إلى الممول.`;
      impactOfNewFactsEn = `Compared with prior facts, new facts (${newSignalsAr.length} update(s)) shift scrutiny from surface operational overlap toward substantive economic risk/ownership examination without triggering automatic rejection or shifting ETA's burden of proof.`;
    } else if (addsIndependenceSupport) {
      impactOfNewFactsAr = `مقارنة بالوقائع السابقة: عززت الوقائع الجديدة (${addedListText}) جانب الاستقلال الاقتصادي الفعلي من حيث تحمل المخاطر وملكية المخزون والتسعير، مع بقاء الحاجة للتحقق المستندي من انتظام السجلات الفعلية دون اعتبار الفواتير أو التحويلات دليلًا قاطعًا وحدها.`;
      impactOfNewFactsEn =
        'Compared with prior facts, newly supplied ownership, risk-bearing, and pricing facts strengthen economic independence indicators, subject to documentary verification.';
    } else {
      impactOfNewFactsAr = `مقارنة بالوقائع السابقة: أضافت الوقائع الجديدة (${addedListText})، مما يوسع نطاق الفحص ليشمل المحور التشغيلي والاقتصادي بجانب المظهر القانوني، مع بقاء النتيجة غير محسومة نهائيًا وعدم كفاية عناصر مثل الفواتير أو المخازن أو الموظفين وحدها لإثبات الاستقلال أو التجزئة.`;
      impactOfNewFactsEn =
        'Compared with prior facts, new details broaden examination across legal, operational, and economic dimensions while keeping the final determination open.';
    }
  }

  // D. Rule 9: Missing Info & Documents (explicitly NOT standalone statutory conditions)
  const missingInfoAndDocsAr: string[] = [];
  const missingInfoAndDocsEn: string[] = [];

  if (
    !currentSplit.inventoryOwnershipTransferTiming ||
    currentSplit.inventoryOwnershipTransferTiming === 'unclear'
  ) {
    missingInfoAndDocsAr.push('عقود التوريد أو البيع وأذون التسليم والاستلام لبيان التوقيت الفعلي لانتقال ملكية البضاعة.');
    missingInfoAndDocsEn.push('Supply/sales contracts and delivery notes to verify timing of title transfer.');
  }
  if (!currentSplit.riskBearer || currentSplit.riskBearer === 'shared_or_unclear') {
    missingInfoAndDocsAr.push('ما يثبت الطرف الذي يتحمل فعليًا خسائر التلف والسرقة وعدم البيع والتقادم ومحاضر الجرد/التسوية.');
    missingInfoAndDocsEn.push('Records clarifying who actually bears damage, theft, non-sale, and obsolescence losses.');
  }
  if (!currentSplit.invoiceNature || currentSplit.invoiceNature === 'unclear') {
    missingInfoAndDocsAr.push('بيان طبيعة الفواتير والتسويات الحسابية وتوقيت إصدارها ومطابقتها لحركة المخزون الفعلية.');
    missingInfoAndDocsEn.push('Clarification of whether invoices represent immediate sales or deferred accounting settlements.');
  }
  if (currentSplit.hasIndependentPricing === null || currentSplit.hasIndependentPricing === undefined) {
    missingInfoAndDocsAr.push('آلية تحديد أسعار البيع للعملاء ومدى استقلال كل شركة في وضع سياسة التسعير والخصومات.');
    missingInfoAndDocsEn.push('Pricing policy details showing who controls final customer prices.');
  }
  if (!currentSplit.returnsRiskBearer) {
    missingInfoAndDocsAr.push('كيفية معالجة المرتجعات والبضاعة الراكدة ومن يتحمل تكلفتها ماليًا.');
    missingInfoAndDocsEn.push('Policy and accounting treatment for customer returns and unsold goods.');
  }
  if (currentSplit.hasIndependentCustomers === null || currentSplit.hasIndependentCustomers === undefined) {
    missingInfoAndDocsAr.push('مدى اختلاف أو تداخل قاعدة العملاء الفعليين لكل من الشركتين.');
    missingInfoAndDocsEn.push('Degree of customer base separation between both entities.');
  }
  if (currentSplit.usesOtherCompanyWarehouse || currentSplit.usesOtherCompanyEmployees) {
    missingInfoAndDocsAr.push('اتفاقات أو مقابل استخدام المخازن أو الموظفين وتوزيع تكلفتها بين الشركتين (كمستندات فحص استرشادية، وليست شروطًا قانونية إضافية).');
    missingInfoAndDocsEn.push('Warehouse/staff cost-sharing agreements (evidential audit docs, NOT statutory conditions).');
  }
  missingInfoAndDocsAr.push(
    'تنبيه قانوني مهم: المستندات والبيانات المذكورة أعلاه لازمة لاستكمال التحليل الواقعي والفحص فقط، ولا تُعد شروطًا قانونية جديدة غير منصوص عليها في القانون 6 لسنة 2025.'
  );
  missingInfoAndDocsEn.push(
    'Legal Notice: The above documents/facts are strictly for factual examination and must NOT be treated as standalone statutory conditions under Law 6 of 2025.'
  );

  // E. Legally Certain vs Not Yet Resolved (Rules 7, 8, 9, 10)
  const legallyCertainAr: string[] = [
    'عبء الإثبات القانوني الأصلي يقع حصريًا على مصلحة الضرائب المصرية بموجب المادة (4) بند (2) من القانون 6 لسنة 2025، ولا يُطالب الممول بإثبات انتفاء المخالفة كعبء أصلي.',
    'الاستقلال القانوني الظاهري والتشغيلي والاقتصادي محاور متمايزة، ولا يُفترض أن ثبوت أحدها يثبت الآخر تلقائيًا.',
    'الفواتير والتحويلات البنكية بين الشركتين لا تُعد دليلًا قاطعًا على الاستقلال الاقتصادي بمفردها.',
    'استخدام مخازن أو موظفي شركة أخرى لا يُعد دليلًا قاطعًا على تجزئة النشاط بمفرده.',
  ];

  const legallyCertainEn: string[] = [
    'Under Article 4(2), the Egyptian Tax Authority strictly bears the original burden of proof; the taxpayer cannot be required to prove the absence of a violation.',
    'Apparent legal, operational, and economic independence are distinct axes; one does not automatically prove another.',
    'Invoices and bank transfers are NOT conclusive proof of economic independence.',
    'Using another company’s warehouse or employees is NOT conclusive proof of activity splitting.',
  ];

  const notYetResolvedAr: string[] = [
    'ما إذا كان هناك قصد فعلي للدخول تحت مظلة القانون 6 لسنة 2025 بغير وجه حق أو تقسيم لنشاط قائم دون مبرر اقتصادي.',
    'الطبيعة الاقتصادية النهائية للعلاقة بين الشركتين (بيع قطعي مستقل أم وكالة/تسوية لاحقة) إلى حين مطابقة العقود وتوقيت انتقال الملكية والمخاطر.',
    'ثبوت أو انتفاء الاستقلال الاقتصادي الكامل في الواقع العملي قبل الفحص المستندي الشامل.',
  ];

  const notYetResolvedEn: string[] = [
    'Whether there is unlawful intent to enter Law 6/2025 or artificial splitting of a pre-existing activity without economic justification.',
    'Final economic substance of inter-company transactions pending verification of contracts, title transfer timing, and risk bearing.',
    'Final determination of full economic independence prior to documentary examination.',
  ];

  return {
    triggered: true,
    threeAxisDistinctionAr,
    threeAxisDistinctionEn,
    ownershipTransferTimingAr,
    ownershipTransferTimingEn,
    riskAnalysisAr,
    riskAnalysisEn,
    invoiceAndSettlementNatureAr,
    invoiceAndSettlementNatureEn,
    commercialChainRelationAr,
    commercialChainRelationEn,
    supportingIndependenceAr,
    supportingIndependenceEn,
    requiringExaminationAr,
    requiringExaminationEn,
    impactOfNewFactsAr,
    impactOfNewFactsEn,
    missingInfoAndDocsAr,
    missingInfoAndDocsEn,
    legallyCertainAr,
    legallyCertainEn,
    notYetResolvedAr,
    notYetResolvedEn,
  };
}
