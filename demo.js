'use strict';

const leadDemo = document.querySelector('[data-demo="lead"]');
const ragDemo = document.querySelector('[data-demo="rag"]');
const reduceDemoMotion = matchMedia('(prefers-reduced-motion: reduce)');

function emphasizeChange(element, delay = 0) {
  if (!reduceDemoMotion.matches) {
    element.animate([
      { opacity: .66, transform: 'translateY(4px)' },
      { opacity: 1, transform: 'translateY(0)' }
    ], { duration: 250, delay, fill: 'backwards', easing: 'cubic-bezier(.25,.1,.25,1)' });
  }
}

if (leadDemo) {
  // Editorial abstracts from the paired project evaluation. The page replays saved results.
  const samples = {
    disputed: {
      status: '局部待核', tone: 'attention',
      input: '附件列入甲供应商，同日澄清函却称名单可能沿用旧版。乙供应商有另一份独立订单。',
      reason: '甲的资格有冲突。乙的独立订单有依据，保留为候选。',
      next: '交人工核实甲的最终名单，乙的判断继续有效。'
    },
    excluded: {
      status: '零合格候选', tone: 'success',
      input: '项目提供了完整主体名单，材料逐项排除了直接供货、间接供应、股权和收益分成关系。',
      reason: '材料充分，各条关系都有排除依据。本次可以记录为零合格候选。',
      next: '归档各条排除依据，本次无需人工复核。'
    },
    incomplete: {
      status: '资料不足', tone: 'attention',
      input: '一份简报只写了某个匿名工业项目通过实验。用途、实施主体和供货关系均无资料。',
      reason: '证据只支持实验通过。现阶段无法判断哪些企业受影响，也无法排除存在候选。',
      next: '请求补充产品用途、参与主体和业务关系，再评估。'
    }
  };
  leadDemo.querySelector('fieldset').addEventListener('change', event => {
    const sample = samples[event.target.value];
    if (!sample) return;
    leadDemo.querySelector('[data-lead-input]').textContent = sample.input;
    const status = leadDemo.querySelector('[data-lead-status]');
    status.textContent = sample.status;
    status.dataset.tone = sample.tone;
    leadDemo.querySelector('[data-lead-reason]').textContent = sample.reason;
    leadDemo.querySelector('[data-lead-next]').textContent = sample.next;
    emphasizeChange(leadDemo.querySelector('.demo-output'));
  });
}

if (ragDemo) {
  const materials = {
    1: {
      source: '星河咖啡机的保修期为24个月，保修服务仅覆盖正常使用。',
      draft: '星河咖啡机享 24 个月保修，仅覆盖正常使用。'
    },
    2: {
      source: '星河咖啡机的保修期改为36个月。',
      draft: '新版产品说明将星河咖啡机保修期更新为 36 个月。'
    }
  };
  let sourceVersion = 1;
  let draftVersion = 1;

  const sourceVersionLabel = ragDemo.querySelector('[data-source-version]');
  const sourceText = ragDemo.querySelector('[data-source-text]');
  const draftStatus = ragDemo.querySelector('[data-draft-status]');
  const draftText = ragDemo.querySelector('[data-draft-text]');
  const citationTitle = ragDemo.querySelector('[data-citation-title]');
  const citationText = ragDemo.querySelector('[data-citation-text]');
  const reviewResult = ragDemo.querySelector('[data-review-result]');
  const revise = ragDemo.querySelector('[data-action="revise-source"]');
  const refresh = ragDemo.querySelector('[data-action="refresh-draft"]');

  revise.addEventListener('click', () => {
    sourceVersion = 2;
    sourceVersionLabel.textContent = 'v2';
    sourceText.textContent = materials[sourceVersion].source;
    draftStatus.textContent = '旧引用 v1';
    draftStatus.dataset.tone = 'attention';
    revise.disabled = true;
    refresh.disabled = false;
    delete reviewResult.dataset.tone;
    reviewResult.textContent = '手册已经更新。保留旧稿，检查它是否还能送审。';
    emphasizeChange(draftStatus);
  });

  refresh.addEventListener('click', () => {
    draftVersion = sourceVersion;
    draftText.textContent = materials[draftVersion].draft;
    citationTitle.textContent = '星河产品说明 v' + draftVersion + ' · 第 2 行';
    citationText.textContent = materials[draftVersion].source;
    draftStatus.textContent = '引用 v' + draftVersion;
    draftStatus.dataset.tone = 'success';
    refresh.disabled = true;
    delete reviewResult.dataset.tone;
    reviewResult.textContent = '已按最新版资料更新草稿。可以再次检查送审条件。';
    emphasizeChange(draftStatus);
  });

  ragDemo.querySelector('[data-action="review-draft"]').addEventListener('click', () => {
    const canReview = draftVersion === sourceVersion;
    reviewResult.dataset.tone = canReview ? 'success' : 'attention';
    reviewResult.textContent = canReview
      ? '通过引用检查，可以交给人工审核。'
      : '已拦截。草稿仍引用 v1，当前资料为 v2。请刷新草稿后重试。';
    emphasizeChange(reviewResult);
  });
}
