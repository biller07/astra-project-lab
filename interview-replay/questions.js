'use strict'

var QuestionBank = {
  auto: [
    {
      id: 'A1',
      zh: {
        title: '清洗一批标签',
        ask: '怎样去掉首尾空格、空标签和重复项，同时保留首次出现的顺序？请说出处理结果。',
        fixture: '输入 [" B ", "A", "B", "b", "  "]\n规则区分大小写。',
        follow: '如果先去重再去空格，哪两个输入会造成问题？',
        checks: ['先去首尾空格，再丢弃空串', '依次输出 B、A、b', '解释两种 B 为何会漏掉重复'],
        before: '把输入放进集合，重复项自然就没了。',
        after: '我会逐项去掉首尾空格，跳过空串。只有第一次见到的标签才追加，结果依次是 B、A、b。先去重会把带空格的 B 和普通 B 当成两项，清洗后就会剩下两个 B。',
        limit: '这里只处理字符串。大小写不同的标签按规则保留。'
      },
      en: {
        title: 'Clean a batch of tags',
        ask: 'How would you trim tags, drop blanks and remove duplicates in first-seen order? Give the output.',
        fixture: 'Input [" B ", "A", "B", "b", "  "]\nMatching is case-sensitive.',
        follow: 'Which two inputs cause trouble if you deduplicate before trimming?',
        checks: ['Trim first and drop empty strings', 'Return B, A, b in order', 'Explain why both copies of B could survive'],
        before: 'I’d put the input in a set to remove duplicates.',
        after: 'I’d trim each tag, skip empty strings and append a tag only the first time I see it. That gives B, A, b. If I deduplicated first, the padded B and the plain B would look different. Both would turn into B after trimming.',
        limit: 'The inputs are strings. The rule treats uppercase and lowercase tags as distinct.'
      }
    },
    {
      id: 'A2',
      zh: {
        title: '超时后能否重试',
        ask: '自动任务提交后没有收到结果。怎样安排重试，避免重复创建任务？',
        fixture: '同一个任务最多提交 3 次，含首次。\n首次超时。接收端承诺在重试期间按任务键去重。',
        follow: '如果接收端不支持去重，你还会自动重试吗？',
        checks: ['说明超时后结果仍未知', '复用同一任务键，最多再试两次', '无去重保障时先核对状态'],
        before: '超时说明任务失败了，重新提交就行。',
        after: '任务可能已经创建，只是响应没回来。我会复用原任务键和参数，等一会儿再试，最多补两次，确认成功就停。若接收端不去重，我会先查任务状态。查不清就标记待核对，暂停自动提交。',
        limit: '安全重试依赖接收端的去重约定。仅靠客户端无法保证任务只执行一次。'
      },
      en: {
        title: 'Retry after a timeout',
        ask: 'An automated submission times out. How would you retry without creating duplicate jobs?',
        fixture: 'At most 3 submissions per job, including the first.\nAttempt 1 times out. The receiver deduplicates by job key throughout the retry window.',
        follow: 'Would you still retry automatically if the receiver could not deduplicate?',
        checks: ['Explain why the outcome is unknown', 'Reuse the key for at most two retries', 'Check status if deduplication is unavailable'],
        before: 'The job failed when it timed out, so I’d submit it again.',
        after: 'The job may have been created even though the response never arrived. I’d wait and retry with the same key and parameters, at most twice more, stopping on success. Without deduplication, I’d check job status first. If it’s unclear, I’d pause submissions and flag the job for review.',
        limit: 'Safe retries depend on the receiver’s contract. The client alone cannot guarantee exactly-once execution.'
      }
    },
    {
      id: 'A3',
      zh: {
        title: '截断时保住旧版',
        ask: '脚本要替换一份可用的旧文件。请设计写入顺序，并说明每次尝试后正式文件应是什么内容。',
        fixture: '旧版 OLD。新版应为 4 字节，有可信的内容摘要。\n三次依次收到 AB、ABXD、ABCD，均为 ASCII。\n只有 ABCD 与预期摘要匹配。',
        follow: '若校验通过后、替换前进程退出，重启时怎么处理？',
        checks: ['先写同目录临时文件，校验后再替换', '依次得到 OLD、OLD、ABCD', '区分长度与内容校验，说明重启策略'],
        before: '我会直接覆盖旧文件，写完看一下大小对不对。',
        after: '我会先写同目录的临时文件，关闭后检查长度和摘要。AB 太短，ABXD 等长但内容错，两次都保留 OLD。只有 ABCD 通过，才用文件系统支持的原子替换。若替换前退出，重启仍读 OLD，清理本任务的临时文件后重试。',
        limit: '假设只有一个写入者，文件系统支持同目录原子替换。断电后的持久性需要单独验证。'
      },
      en: {
        title: 'Preserve a good file',
        ask: 'A script needs to replace a valid file. In what order would you write and check the data? What should the final path contain after each attempt?',
        fixture: 'Old file OLD. The update has a trusted digest and a length of 4 bytes.\nAttempts receive AB, ABXD, then ABCD, all ASCII.\nOnly ABCD matches the expected digest.',
        follow: 'What if the process exits after validation but before replacement?',
        checks: ['Stage in the same directory and validate before replacement', 'Give OLD, OLD, ABCD in order', 'Explain the two checks and the restart plan'],
        before: 'I’d overwrite the file and check its size when I’m done.',
        after: 'I’d write a temporary file in the same directory, close it and check its length and digest. AB is short. ABXD has the right length but the wrong content. Both leave OLD in place. Only ABCD qualifies for atomic replacement. If the process exits before replacement, I’d read OLD on restart, discard this job’s temporary file and retry.',
        limit: 'Assume one writer and a file system that supports atomic replacement in the same directory. Power-loss durability needs separate testing.'
      }
    }
  ],
  qa: [
    {
      id: 'Q1',
      zh: {
        title: '层数的两个边界',
        ask: '只能选 4 个整数测试层数校验。你会选哪些？每个值应该通过还是被拒绝？',
        fixture: '校验函数接受 1 到 6 层，含两端。\n超出范围必须拒绝。',
        follow: '若上限条件误写成小于 6，哪个用例能直接发现？',
        checks: ['覆盖 0 拒绝、1 通过', '覆盖 6 通过、7 拒绝', '指出 6 能发现上限误写'],
        before: '我会挑 2、3、4、5，看看常用层数是否都能用。',
        after: '我会在两端各选一对相邻值。0 应拒绝，1 应通过。6 应通过，7 应拒绝。若代码写成小于 6，合法的 6 就会被拒绝，这条测试会失败。',
        limit: '这四例针对整数边界。小数、空值和界面交互尚未覆盖。'
      },
      en: {
        title: 'Test both ends of a range',
        ask: 'You can test the layer validator with only four integers. Which values would you pick, and should each pass or fail?',
        fixture: 'Valid layer counts run from 1 through 6 inclusive.\nOut-of-range values must be rejected.',
        follow: 'Which case catches a mistaken upper bound of less than 6?',
        checks: ['Reject 0 and accept 1', 'Accept 6 and reject 7', 'Identify 6 as the case that catches the bug'],
        before: 'I’d try 2, 3, 4 and 5 to cover the common settings.',
        after: 'I’d take two adjacent values at each end. Reject 0 and accept 1. Accept 6 and reject 7. If the code checks for less than 6, it rejects a valid 6, so that test fails.',
        limit: 'These four cases cover integer boundaries. Fractions, missing values and UI interactions are outside this check.'
      }
    },
    {
      id: 'Q2',
      zh: {
        title: '复现旧结果回填',
        ask: '偶尔会看到旧搜索结果覆盖新结果。怎样写一条不靠运气的回归测试？',
        fixture: '先发请求 1 查 A，再发请求 2 查 B。\n始终只允许最近发出的请求更新结果。',
        follow: '如果连续查 A、B、A，只比较搜索词够吗？',
        checks: ['控制响应顺序，先放行 2 再放行 1', '两次渲染后都断言显示 B 的结果', '用不同结果区分两次 A 请求'],
        before: '我会快速切换几次搜索词，再等两秒看页面。',
        after: '我会用能手动放行的模拟响应。先让请求 2 返回，等界面更新后断言显示 B。再放行请求 1，等处理完成后仍应显示 B。查 A、B、A 时，我会给两次 A 不同的结果，先回新版再回旧版，验证留下的是请求 3 的结果。',
        limit: '模拟响应能复现指定顺序，无法据此估算真实网络中的故障频率。'
      },
      en: {
        title: 'Reproduce a stale result',
        ask: 'An older search sometimes overwrites newer results. How would you make the regression test deterministic?',
        fixture: 'Request 1 searches for A, then request 2 searches for B.\nOnly the most recently issued request may update the results.',
        follow: 'If the searches are A, B, A, is comparing the query text enough?',
        checks: ['Release response 2 before response 1', 'Check for B after each response is handled', 'Give the two A requests distinct results'],
        before: 'I’d switch queries quickly a few times and check the page after two seconds.',
        after: 'I’d use mock responses that I can release on demand. I’d release response 2, wait for the UI update and check for B. Once response 1 is handled, I’d check for B again. For A, B, A, I’d give the two A requests different results, deliver the newer A first and verify that request 3 still wins after the older A arrives.',
        limit: 'Controlled responses reproduce a specific order. They do not establish how often it occurs on a real network.'
      }
    },
    {
      id: 'Q3',
      zh: {
        title: '翻页少了一条',
        ask: '两页合计条数正确。请判断能否验收，给出可复现的缺陷描述和回归断言。',
        fixture: '固定数据 A(9)、B(8)、C(8)、D(7)。分数降序，同分按字母升序。\n每页 2 条。实得第 1 页 A、B，第 2 页 B、D。',
        follow: '如果第 2 页改成 D、C，哪些断言会通过，哪些仍会失败？',
        checks: ['写清期望第二页 C、D 和实际 B、D', '识别重复的 B 和缺失的 C', '分别校验完整性、唯一性与顺序'],
        before: '每页两条，总数也是四条，分页应该没问题。',
        after: '我会固定这四条数据，从第一页翻到第二页。按排序规则应看到 C、D，实际是 B、D，B 重复而 C 丢失。我会核对合并后的标识集合、每个标识出现次数，以及完整顺序 A、B、C、D。如果第二页是 D、C，数据齐全且无重复，但顺序仍错。',
        limit: '固定数据能证明输出不符合约定。没有查询实现或执行记录，无法断定根因。'
      },
      en: {
        title: 'Find a missing row',
        ask: 'Two pages have the right total row count. Would you accept the result? Give a reproducible bug report and regression checks.',
        fixture: 'Fixed rows A(9), B(8), C(8), D(7). Sort by score descending, then letter ascending.\nPage size 2. Actual page 1 is A, B. Page 2 is B, D.',
        follow: 'If page 2 changes to D, C, which checks pass and which still fail?',
        checks: ['Compare expected C, D with actual B, D', 'Name duplicate B and missing C', 'Check completeness, uniqueness and order separately'],
        before: 'Each page has two rows and the total is four, so pagination looks fine.',
        after: 'I’d load those four rows and advance from page 1 to page 2. The sort rule gives C, D, but I get B, D. B repeats and C is missing. Across both pages I’d check the set of IDs, the count of each ID and the exact sequence A, B, C, D. If page 2 becomes D, C, all IDs are present exactly once, but the order still fails.',
        limit: 'The fixed data demonstrates an output mismatch. Identifying the cause requires more evidence, such as the query or an execution trace.'
      }
    }
  ],
  ui: [
    {
      id: 'U1',
      zh: {
        title: '进度条为何越界',
        ask: '标签显示 75%，进度条却超出了容器。你会检查哪个值，应该在哪一步转换？',
        fixture: '滑块输出 0 到 100 的整数，当前为 75。\n绘制函数用 200 像素乘以传入比例，比例应在 0 到 1 之间。',
        follow: '滑块回到 0 时怎样避免误显示默认进度？',
        checks: ['算出误传 75 会得到 15000 像素', '传入 0.75，得到 150 像素', '保留合法的 0，验证宽度为 0'],
        before: '我会给容器加上溢出隐藏，这样就看不到多出来的部分了。',
        after: '我会先看绘制函数收到的参数。直接传 75 会算出 15000 像素。我会保留标签的百分数，在调用绘制函数前除以 100，传入 0.75，宽度就是 150 像素。仅在值缺失时用默认值，并验证输入 0 时宽度为 0。',
        limit: '这是给定公式下的计算。还需要在页面上核对布局和实际绘制尺寸。'
      },
      en: {
        title: 'Why does the bar overflow?',
        ask: 'The label says 75%, but the progress bar spills out of its container. Which value would you inspect, and where would you convert it?',
        fixture: 'The slider emits integers from 0 to 100. Its current value is 75.\nThe drawing function multiplies 200 pixels by a ratio between 0 and 1.',
        follow: 'How would you prevent the default progress from appearing when the slider returns to zero?',
        checks: ['Show that passing 75 gives 15,000 pixels', 'Pass 0.75 to get 150 pixels', 'Preserve zero and verify zero width'],
        before: 'I’d hide the overflow so the extra part disappears.',
        after: 'I’d inspect the argument going into the drawing function. Passing 75 gives 15,000 pixels. I’d keep the percentage for the label and divide by 100 before drawing. Passing 0.75 gives 150 pixels. I’d use a default only for missing values and check that an input of zero draws a bar of zero width.',
        limit: 'This calculation follows the supplied formula. The actual layout and rendered size still need a browser check.'
      }
    },
    {
      id: 'U2',
      zh: {
        title: '合并连续重绘',
        ask: '拖动滑块时绘制开销很大。如何减少重复绘制，同时保留最新输入？',
        fixture: '同一帧的回调执行前，依次收到 20、45、80。\n这次回调完成后又收到 60。',
        follow: '如果回调一直使用首次输入的值，会看到什么？怎么测试？',
        checks: ['每次输入都保存最新值', '用待绘制标记限制到一个帧回调', '手动推进两帧，依次只绘制 80、60'],
        before: '每次滑块变化都调用 requestAnimationFrame，浏览器会帮我合并。',
        after: '每次输入我都保存最新值。如果还没安排绘制，就请求一帧并设好标记。回调先清除标记，再读取最新值绘制。测试时用可手动推进的帧队列，第一帧只画 80，下一帧画 60。如果回调记住的是第一次传入的值，第一帧就会错画成 20。',
        limit: '减少同一帧的绘制次数无法保证帧率。单次绘制耗时还要测量。'
      },
      en: {
        title: 'Coalesce redraws',
        ask: 'Drawing is expensive while a slider moves. How would you reduce redundant draws and keep the latest input?',
        fixture: 'Values 20, 45 and 80 arrive before the first frame callback runs.\nA value of 60 arrives after that callback finishes.',
        follow: 'What would happen if the callback captured the first value? How would you test it?',
        checks: ['Store the latest value on every input', 'Keep only one frame callback pending', 'Advance two frames and draw only 80, then 60'],
        before: 'I’d call requestAnimationFrame for every change and let the browser combine them.',
        after: 'I’d update the latest value on every input and request a frame only if none is pending. The callback clears the pending flag and reads the latest value to draw. I’d step through a fake frame queue and expect one draw of 80, then one of 60. Capturing the first value would incorrectly draw 20 on the first frame.',
        limit: 'Fewer draws per frame do not guarantee a particular frame rate. Each draw still needs to be timed.'
      }
    },
    {
      id: 'U3',
      zh: {
        title: '弹窗关闭后焦点去哪',
        ask: '只用键盘操作删除确认框。请从打开到关闭，说明焦点应如何移动，以及你会怎样验证。',
        fixture: '列表依次有 A、B、C 三行，从 B 的删除按钮打开模态框。\n框内只有“取消”和“确认删除”。确认后 B 行消失。\n列表为空时仍有“新增”按钮。',
        follow: '如果删除的是最后一行，或列表里唯一的一行，关闭后焦点放在哪里？',
        checks: ['打开先聚焦取消，正反向切换都留在框内', '按 Escape 取消并返回原按钮', '删除后验证下一行、上一行和空列表的落点'],
        before: '给弹窗加个关闭按钮，按 Tab 就能继续操作。',
        after: '我会把初始焦点放在取消，逐次检查 Tab 和 Shift+Tab 都只在两个按钮间循环。按 Escape 应保留 B，并把焦点还给原按钮。确认删除 B 后，我会等列表更新，再检查焦点在 C 的删除按钮上。删末行就回上一行，删到空列表就聚焦新增。',
        limit: '这是本例选定的焦点策略。键盘检查无法代替读屏测试或完整的无障碍评估。'
      },
      en: {
        title: 'Where should focus go?',
        ask: 'Walk through a delete confirmation dialog using only the keyboard. How should focus move, and how would you verify it?',
        fixture: 'Rows A, B and C appear in order. The Delete button in row B opens a modal.\nIts only controls are Cancel and Confirm deletion. Confirming removes B.\nAn Add button remains when the list is empty.',
        follow: 'Where would focus land after deleting the last row or the only remaining row?',
        checks: ['Focus Cancel first and cycle both ways inside the dialog', 'Use Escape to cancel and restore the trigger', 'Check the next row, previous row and empty-list fallback'],
        before: 'I’d add a close button so people can press Tab to move on.',
        after: 'I’d start on Cancel and check each Tab and Shift+Tab press to make sure focus cycles between the two buttons. Escape should keep B and return focus to its Delete button. After confirming deletion of B, I’d wait for the list update and check focus on C’s Delete button. For the last row I’d use the previous row, and for an empty list I’d focus Add.',
        limit: 'This is one focus policy for this example. Keyboard checks alone cannot establish screen reader support or full accessibility.'
      }
    }
  ]
}

if (typeof module !== 'undefined' && module.exports) module.exports = QuestionBank
