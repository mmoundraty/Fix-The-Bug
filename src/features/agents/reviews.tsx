'use client';
import { useState } from 'react';
import { BUGS } from '@/game/config/bugs';
import { contractInfo } from '@/game/engine/project';
import type { Job } from '@/game/types';
import { audio } from '@/lib/audio';
import { sleep } from '@/lib/sleep';
import { send, useGame } from '@/stores/game';
import { TokenSpan } from '../debugging/code-lines';
import { tokenize } from '@/game/code/tokenize';
import { AgentAvatar } from './avatar';
import css from './team.module.css';

/** Patches an agent was not sure about. Sometimes it is right to worry: read before stamping. */
export function Reviews() {
  const jobs = useGame((s) => s.snap.jobs);
  const waiting = jobs.filter((j) => j.status === 'review');
  if (!waiting.length) return null;
  return (
    <section className={css.reviews} aria-label="Patches to review">
      {waiting.map((job) => <Patch key={job.id} job={job} />)}
    </section>
  );
}

function Patch({ job }: { job: Job }) {
  const snap = useGame((s) => s.snap);
  const [verdict, setVerdict] = useState<'approve' | 'reject' | null>(null);
  const agent = snap.agents.find((a) => a.id === job.agentId);
  const contract = snap.contracts.find((c) => c.id === job.contractId);
  const bug = contract?.bugs.find((b) => b.id === job.bugId);
  const patch = snap.patches[job.id];
  if (!agent || !contract || !bug || !patch) return null;
  const decide = async (approve: boolean) => {
    if (verdict) return;
    setVerdict(approve ? 'approve' : 'reject');
    audio.sfx('stamp', { pitch: approve ? 0 : -4 });
    // The answer takes this patch off the pile, so the stamp comes first.
    if (!(await send({ type: 'review', jobId: job.id, approve }, { after: sleep(380) }))) setVerdict(null);
  };
  return (
    <article className={css.patch} data-verdict={verdict ?? undefined}>
      <header>
        <AgentAvatar type={agent.type} seed={agent.seed} mood="review" size={56} />
        <div className="min-w-0 flex-1">
          <b>{agent.name} is not sure about this one</b>
          <small>{BUGS[bug.type].name} in {contract.files[bug.fileIndex]?.path}, {contractInfo(contract).name}</small>
        </div>
      </header>
      <div className={css.diff}>
        {patch.before.map((line, i) => <p key={`-${i}`} data-side="old"><i>-</i>{line || ' '}</p>)}
        {patch.after.map((line, i) => <p key={`+${i}`} data-side="new"><i>+</i>{line ? tokenize(line).map((t) => <TokenSpan key={t.col} token={t} />) : ' '}</p>)}
      </div>
      <footer>
        <p>Is the new code clean? A bad patch breaks something else.</p>
        <button type="button" className="keycap keycap-dark" onClick={() => decide(false)}>Send it back</button>
        <button type="button" className="keycap keycap-fix" onClick={() => decide(true)}>Approve</button>
      </footer>
      {verdict && <span className={css.verdict}>{verdict === 'approve' ? 'Approved' : 'Try again'}</span>}
    </article>
  );
}
