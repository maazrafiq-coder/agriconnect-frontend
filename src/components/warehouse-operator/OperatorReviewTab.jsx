import { Card, EmptyState } from '../ui';
import ClarificationThread from '../ClarificationThread';

// ─── OperatorReviewTab ───
export function OperatorReviewTab({ clarifications, handleRespondToClarification }) {
  return (
    clarifications.length === 0 ? (
      <Card><EmptyState icon="search" title="No open questions" subtitle="AgriConnect has no questions about your listing right now." /></Card>
    ) : (
      <ClarificationThread
        clarifications={clarifications}
        viewerRole="subject"
        onRespond={handleRespondToClarification}
      />
    )
  );
}
