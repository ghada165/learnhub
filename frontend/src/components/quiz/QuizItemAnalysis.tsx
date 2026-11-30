import CheckCircle from '@mui/icons-material/CheckCircle';
import { Alert, Box, Chip, Paper, Stack, Typography } from '@mui/material';
import { formatPercent } from '../../lib/format';
import { visuallyHidden } from '../../lib/a11y';
import { tokens } from '../../theme/theme';
import type { ItemFlag, QuestionStat } from '../../types/quiz';

// Chip colours with readable text (4.5:1): red with white, saffron and grey with dark text
const TONES = {
  error: { bgcolor: 'error.main', color: 'error.contrastText' },
  warning: { bgcolor: tokens.saffron, color: tokens.ink },
  info: { bgcolor: 'action.selected', color: 'text.primary' },
} as const;

const FLAGS: Record<ItemFlag, { label: string; advice: string; tone: keyof typeof TONES }> = {
  TOO_HARD: { label: 'Trop difficile', advice: 'moins d’un tiers de bonnes réponses : la leçon ou la question est à clarifier', tone: 'error' },
  STRONG_DISTRACTOR: { label: 'Piège fréquent', advice: 'une mauvaise réponse est plus choisie que la bonne : une idée fausse répandue, ou une question ambiguë', tone: 'warning' },
  NOT_DISCRIMINATING: { label: 'Ne départage pas', advice: 'les apprenants qui réussissent le quiz ne la réussissent pas mieux que les autres : vérifiez la formulation', tone: 'warning' },
  TOO_EASY: { label: 'Très facile', advice: 'presque tout le monde la réussit : elle n’apprend pas grand-chose sur le niveau', tone: 'info' },
};

/**
 * Item analysis: for each question, the success rate, how often each answer was picked, and warnings that point
 * to a question to rewrite. The better and weaker halves of attempts are compared from 6 attempts on.
 */
export function QuizItemAnalysis({ questions }: { questions: QuestionStat[] }) {
  const flagged = questions.map((q, i) => ({ q, n: i + 1 })).filter(({ q }) => q.flags.some((f) => f !== 'TOO_EASY'));
  return (
    <Box data-testid="item-analysis">
      {flagged.length > 0 ? (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {flagged.length > 1 ? `${flagged.length} questions à revoir` : '1 question à revoir'} :{' '}
          {flagged.map(({ q, n }) => `Q${n} (${q.flags.filter((f) => f !== 'TOO_EASY').map((f) => FLAGS[f].label.toLowerCase()).join(', ')})`).join(' ; ')}.
        </Alert>
      ) : (
        questions.some((q) => q.answered > 0) && (
          <Alert severity="success" sx={{ mb: 2 }}>
            Aucune question ne pose problème pour le moment.
          </Alert>
        )
      )}
      <Stack component="ol" spacing={2} sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {questions.map((q, index) => {
          const total = q.choices.reduce((sum, c) => sum + c.picked, 0);
          return (
            <Paper component="li" key={q.questionId} variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
              <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                <Typography sx={{ minWidth: 0, fontWeight: 600 }}>
                  <Box component="span" sx={{ color: 'text.secondary', mr: 1 }}>
                    Q{index + 1}
                  </Box>
                  {q.text}
                </Typography>
                <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
                  <Typography sx={{ fontWeight: 700, fontSize: '1.2rem', lineHeight: 1.2 }}>
                    {q.successRate === null ? '–' : formatPercent(q.successRate)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {q.answered > 1 ? `de ${q.answered} réponses` : q.answered === 1 ? 'd’1 réponse' : 'aucune réponse'}
                  </Typography>
                </Box>
              </Stack>

              {q.flags.length > 0 && (
                <Stack spacing={0.5} sx={{ mb: 1.5 }}>
                  {q.flags.map((f) => (
                    <Stack key={f} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                      <Chip size="small" label={FLAGS[f].label} sx={{ ...TONES[FLAGS[f].tone], fontWeight: 600, flexShrink: 0 }} />
                      <Typography variant="body2" color="text.secondary">
                        {FLAGS[f].advice}
                      </Typography>
                    </Stack>
                  ))}
                </Stack>
              )}

              <Stack component="ul" spacing={0.75} sx={{ listStyle: 'none', m: 0, p: 0 }} aria-label={`Réponses choisies à la question ${index + 1}`}>
                {q.choices.map((c) => {
                  const share = total === 0 ? 0 : Math.round((c.picked / total) * 100);
                  return (
                    <Box component="li" key={c.choiceId} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 64px', sm: 'minmax(0, 2fr) 3fr 64px' }, gap: 1.5, alignItems: 'center' }}>
                      <Typography variant="body2" sx={{ fontWeight: c.correct ? 600 : 400, display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
                        {c.correct && <CheckCircle fontSize="inherit" color="success" aria-hidden />}
                        <Box component="span" sx={{ overflowWrap: 'anywhere' }}>{c.text}</Box>
                        {c.correct && <Box component="span" sx={visuallyHidden}>(bonne réponse)</Box>}
                      </Typography>
                      <Box aria-hidden sx={{ display: { xs: 'none', sm: 'block' }, height: 10, borderRadius: 5, bgcolor: 'action.hover', overflow: 'hidden' }}>
                        <Box sx={{ height: '100%', width: `${share}%`, borderRadius: 5, bgcolor: c.correct ? 'success.main' : 'text.disabled' }} />
                      </Box>
                      <Typography variant="body2" sx={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {c.picked} <Box component="span" sx={{ color: 'text.secondary' }}>({share} %)</Box>
                      </Typography>
                    </Box>
                  );
                })}
              </Stack>
              {q.discrimination !== null && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  Indice de discrimination : {String(q.discrimination).replace('.', ',')}
                </Typography>
              )}
            </Paper>
          );
        })}
      </Stack>
    </Box>
  );
}
