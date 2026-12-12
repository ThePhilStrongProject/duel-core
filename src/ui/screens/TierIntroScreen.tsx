import { OPS, OP_SPEC } from '../../core/index.ts';
import { Button } from '../components/Button.tsx';
import { Header } from '../components/Header.tsx';
import { Rev0Wireframe } from '../components/Rev0Wireframe.tsx';

const TIER = 0;
/** Tiers 0 to 10 plus the satirical Cloud LLM epilogue (docs/BRIEF.md). */
const TIER_COUNT = 12;

/** Shown at the start of a match (from P6): what this tier's hardware is and how levels work. */
export function TierIntroScreen({
  onContinue,
  onBack,
  continueLabel = 'Continue to levels',
}: {
  onContinue: () => void;
  onBack: () => void;
  continueLabel?: string;
}) {
  const ops = OPS.filter((op) => OP_SPEC[op].tier <= TIER);

  return (
    <>
      <Header right={<span className="muted">New hardware fitted</span>} />
      <div className="intro">
        <figure className="intro-figure">
          <div className="intro-drawing">
            <Rev0Wireframe />
          </div>
          <figcaption className="muted">Fig 1. A Rev 0 installation, circa 1974.</figcaption>
          <ul className="intro-ops" aria-label={`The ${ops.length} operations`}>
            {ops.map((op) => (
              <li key={op}>{op}</li>
            ))}
          </ul>
          <span className="muted">The {ops.length} operations you have to work with.</span>
        </figure>

        <div className="intro-text">
          <div>
            <span className="muted">
              Hardware tier {TIER + 1} of {TIER_COUNT}
            </span>
            <h2 className="intro-title">Bare Metal</h2>
          </div>
          <p>
            The least hardware that still counts as a computer. One processor, two registers and nothing else. No
            memory, no stack, and the only test it can make is whether a number is zero.
          </p>
          <dl className="intro-spec">
            <dt className="muted">Processor</dt>
            <dd>DC-0, 1 MHz</dd>
            <dt className="muted">Registers</dt>
            <dd>A, B</dd>
            <dt className="muted">Operations</dt>
            <dd>{ops.length}</dd>
            <dt className="muted">Memory</dt>
            <dd>None fitted</dd>
            <dt className="muted">Stack</dt>
            <dd>None fitted</dd>
          </dl>
          <p>
            Each level hands you a task. Numbers arrive on the input tape, and the task says what must come out. Write
            a program that does it.
          </p>
          <p>Pass every test and the next level opens. Finish all nine to earn the next tier of hardware.</p>
        </div>
      </div>
      <div className="row rule">
        <Button onClick={onBack}>[Back]</Button>
        <span className="spacer" />
        <Button variant="key" onClick={onContinue}>
          {continueLabel}
        </Button>
      </div>
    </>
  );
}
