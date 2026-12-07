import { useGame } from './GameContext';

/**
  * Covers the game while the phase is loading. Progress comes from Pixi via the machine:
 *   Pixi --LOAD_PROGRESS--> machine --setState--> store --useGame--> Preloader
  * The Preloader doesn't know Pixi exists.
 */
export function Preloader() {
  const loading = useGame(s => s.phase === 'loading');
  const progress = useGame(s => s.loadProgress);
  const error = useGame(s => (s.phase === 'loading' ? s.error : null));

  return (
    <div className={`preloader ${loading ? '' : 'done'}`} aria-hidden={!loading}>
      <div className="preloader-title">LUCKY SEVENS</div>
      {error ? (
        <div className="preloader-error">
          {error === 'ASSETS_FAILED'
            ? 'Играта не успя да се зареди. Презареди страницата.'
            : 'Няма връзка със сървъра. Опитай пак по-късно.'}
        </div>
      ) : (
        <div className="preloader-bar">
          <div className="preloader-fill" style={{ transform: `scaleX(${progress})` }} />
        </div>
      )}
    </div>
  );
}
