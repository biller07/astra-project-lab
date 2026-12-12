// The engine supplies the first eight events. The ninth is a separate synthetic
// observation. Recalculate the fixture hashes with the Node regression suite.
const Triage = (() => {
  const clean={bytes:'ABCD',sha256:'e12e115acf4552b2568b55e93cbd39394c4ef81c82447fafc997882a02d23677'}
  const changed={bytes:'ABXD',sha256:'bc5e591da78057db0a42cbc72a4c485ead1ca6c1cdee5f408fa0b4a2b99c574a'}
  const samples=[
    {side:'after',current:changed},
    {side:'before',current:clean},
    {side:'after',current:clean}
  ]
  function facts(trace,sample) {
    const events=trace[sample.side]
    const {current}=sample
    const writes=events.filter(e=>e.kind==='apply')
    if(trace.scenario!=='timeout' || !writes.length || events.some(e=>e.id!=='M1' ||
      (e.kind==='apply')!==Boolean(e.receipt)) ||
      new Set(writes.map(e=>e.receipt.ref)).size!==writes.length ||
      writes.some(e=>e.receipt.size!==trace.expected.size || e.receipt.sha256!==trace.expected.sha256))
      throw Error('Incomplete or inconsistent synthetic ledger')
    const same=current.bytes.length===trace.expected.size && current.sha256===trace.expected.sha256
    const verdict=(writes.length>1?'many':'one')+(same?'Same':'Changed')
    return {events,writes,current,same,verdict,expected:trace.expected,
      retries:events.filter(e=>e.kind==='retry').length,acks:events.filter(e=>e.kind==='ack').length}
  }

  function create(trace) {
    let stage,queries,answer,index,number=0,incident
    function reset(next) {
      if (next) number=(number+1)%samples.length
      incident=facts(trace,samples[number])
      stage='plan'
      queries=[]
      answer=null
      index=0
    }
    reset(false)
    const tools=['queue','ledger','hash','resend']
    const verdicts=['oneSame','manySame','oneChanged','manyChanged']
    const controls=['prev','next','start','end','reset','variant']
    function available() {
      if(stage==='replay') return controls
      if(stage==='diagnose') return verdicts
      return tools.filter(id=>!queries.includes(id))
    }
    function act(id) {
      if (!available().includes(id)) return
      if(stage==='replay') {
        const last=incident.events.length
        if(id==='variant'||id==='reset') reset(id==='variant')
        else index=({prev:Math.max(0,index-1),next:Math.min(last,index+1),start:0,end:last})[id]
      } else if(stage==='diagnose') {
        answer=id
        stage='replay'
        index=incident.events.length
      } else {
        queries.push(id)
        stage=queries.includes('ledger')&&queries.includes('hash')?'diagnose':'investigate'
      }
    }
    function seek(i) {
      if (stage==='replay' && Number.isInteger(i)) index=Math.max(0,Math.min(i,incident.events.length))
    }
    function view(lang='zh') {
      const t=(zh,en)=>lang==='en'?en:zh
      const {events,writes,expected,current,same,retries,acks,verdict}=incident
      const labels={
        queue:t('查队列的重投和确认次数','Check redeliveries and acknowledgements'),
        ledger:t('按 M1 查全部业务提交回执','Look up all commit receipts for M1'),
        hash:t('只读核对当前内容与预期摘要','Compare the current bytes with the trusted digest'),
        resend:t('立即再投一次（只做推演）','Resubmit immediately (hypothetical)'),
        oneSame:t('提交一次，当前内容匹配','One commit, current bytes match'),
        manySame:t('重复提交，当前内容匹配','Multiple commits, current bytes match'),
        oneChanged:t('提交一次，当前内容不匹配','One commit, current bytes differ'),
        manyChanged:t('重复提交，当前内容不匹配','Multiple commits, current bytes differ'),
        prev:t('上一步','Back'),next:t('下一步','Next'),start:t('回到开头','First event'),
        end:t('看末尾','Last event'),reset:t('重练本例','Try again'),variant:t('换一例','Next case')
      }
      const actions=available().map(id=>({id,label:labels[id]}))
      const name=t('案例 ','Case ')+(number+1)+' / '+samples.length
      const title=name+' · '+({
        plan:t('你先查什么？','What would you check first?'),
        investigate:t('还缺哪份证据？','What evidence is missing?'),
        diagnose:t('根据两份证据判断','Diagnose the evidence'),
        replay:t('逐条回看','Replay the events')
      })[stage]
      const alert=t('M1 在第 3 秒等待确认超时。随后重投一次。第 8 秒查看时，告警页未显示业务回执，当前大小和预期都是 4 B。',
        'M1 timed out at 3s and was retried once. At 8s the alert shows no commit receipts. Expected and current sizes are both 4 B.')
      const mission=t('查清业务提交了几次，并核实当前内容是否符合预期。每次选一项操作。',
        'Establish how many commits occurred and whether the current bytes match. Choose one check at a time.')
      const lines=[alert]
      const brief=digest=>digest.slice(0,12)+'…'
      const matched=same?t('匹配','match'):t('不匹配','mismatch')
      if(stage==='plan') lines.push(mission)
      if(stage!=='replay') {
        for (const [i,id] of queries.entries()) {
          const info={
            queue:t('重投 '+retries+' 次，队列最终确认 '+acks+' 次。两项都不能确定业务提交次数。',
              retries+' redelivery, '+acks+' final acknowledgement. Neither establishes the commit count.'),
            ledger:writes.map(e=>e.receipt.ref+' @ '+e.time+'s').join(' · ')+
              t('。按 M1 查到的完整提交记录，提交时摘要均为 ',' · Complete M1 ledger. Digest at commit ')+brief(expected.sha256),
            hash:t('预期 ','Expected ')+brief(expected.sha256)+t('，当前 ',' vs current ')+brief(current.sha256)+' · '+matched+
              t('。按完整 SHA-256 比较，此处仅显示前缀。',' · Full SHA-256 compared. Prefixes shown.'),
            resend:t('已拦下。告警页缺少回执，无法据此认定写入失败。追加任务有重复提交风险，本练习不执行写入。','Stopped. Missing receipts on the alert do not establish a failed write. Another submission could duplicate work. No write performed.')
          }[id]
          lines.push((i+1)+'. '+labels[id]+' · '+info)
        }
        if(stage==='investigate') lines.push(t('补齐提交历史和当前内容两方面的证据后再下结论。','Check both historical commits and current content before concluding.'))
        return {stage,title,lines,actions}
      }
      const descriptions={
        enqueue:t('M1 入队','M1 queued'),start:t('开始处理','Processing started'),
        timeout:t('等待确认超时，不能据此判断提交失败','Acknowledgement timed out. Commit status cannot be inferred.'),
        retry:t('队列重投，尚未发生新的提交','Redelivery. No new commit at this event.'),
        dedup:t('M1 已生效，跳过再次写入','M1 already applied. Write skipped.'),
        ack:t('队列收到确认，不校验当前字节','Queue acknowledged. No verification of current bytes.')
      }
      const log=events.map(e=>({time:e.time,kind:e.kind,detail:e.receipt?
        e.receipt.ref+t(' 业务提交 · ',' committed · ')+e.receipt.size+' B · '+brief(e.receipt.sha256):descriptions[e.kind]}))
      log.push({time:8,kind:'inspect',detail:t('独立合成读数 ','Synthetic read ')+current.bytes+' · 4 B · '+matched})
      const currentEvent=log[index]
      const choice=t('你的判断','Your choice')+' · '+labels[answer]
      const observed=t('证据结论','Evidence')+' · '+labels[verdict]
      const reason=t('队列确认 '+acks+' 次，业务回执 '+writes.length+' 条。','Queue acknowledgements '+acks+', commit receipts '+writes.length+'. ')+
        (writes.length>1?t('先查幂等记录和重复影响。','Check idempotency and duplicate effects. '):t('无需因超时直接重投。','A timeout alone does not justify resubmission. '))+
        (same?t('当前摘要匹配。','The current digest matches.'):t('保留当前样本，查提交后发生了什么。日志无法确定变化原因。','Preserve the sample and investigate after commit. The cause is unknown.'))
      const route=t('排查顺序','Checks')+' · '+queries.map(id=>labels[id]).join(' → ')
      const counter=(index+1)+' / '+log.length+' · '+currentEvent.time+'s · '+currentEvent.kind
      const message=counter+' · '+currentEvent.detail
      return {stage,title,lines:[choice,observed,reason,route,message],actions,log,index,
        answer,verdict,correct:answer===verdict,expected:expected.sha256,current:current.sha256}
    }
    return {act,view,seek}
  }
  return {create,facts,samples}
})()
if(typeof module!=='undefined') module.exports=Triage
