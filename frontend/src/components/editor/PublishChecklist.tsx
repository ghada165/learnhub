import CheckCircle from '@mui/icons-material/CheckCircle';
import RadioButtonUnchecked from '@mui/icons-material/RadioButtonUnchecked';
import { Box, Button, LinearProgress, Paper, Stack, Typography } from '@mui/material';
import { visuallyHidden } from '../../lib/a11y';
import type { CourseDetail } from '../../types/course';

export interface Check {
  label: string;
  done: boolean;
  /** Publishing is refused while a required check fails */
  required: boolean;
  tab: 'program' | 'info';
}

/** What makes a course ready to publish: the two blocking rules, then what learners look for on a course page. */
export function publishChecks(detail: CourseDetail): Check[] {
  const lessons = detail.modules.flatMap((m) => m.lessons);
  return [
    { label: 'Au moins une leçon', done: lessons.length > 0, required: true, tab: 'program' },
    { label: 'Chaque vidéo et document a son fichier', done: lessons.every((l) => l.type === 'TEXT' || l.hasMedia), required: true, tab: 'program' },
    { label: 'Un résumé d’une phrase', done: Boolean(detail.summary.shortDescription?.trim()), required: false, tab: 'info' },
    { label: 'Une description détaillée (100 caractères ou plus)', done: (detail.description?.trim().length ?? 0) >= 100, required: false, tab: 'info' },
    { label: 'Une image de couverture', done: detail.thumbnailId !== null, required: false, tab: 'info' },
    { label: 'Trois objectifs ou plus', done: detail.objectives.length >= 3, required: false, tab: 'info' },
    { label: 'Une catégorie', done: detail.summary.category !== null, required: false, tab: 'info' },
    { label: 'Un quiz dans chaque module', done: detail.modules.length > 0 && detail.modules.every((m) => m.quizzes.length > 0), required: false, tab: 'program' },
    { label: 'Une leçon en aperçu gratuit', done: lessons.some((l) => l.preview), required: false, tab: 'program' },
  ];
}

/** "Prêt à publier ?": a score and the list, each missing point linking to where it is fixed. */
export function PublishChecklist({ detail, onOpenTab }: { detail: CourseDetail; onOpenTab: (tab: 'program' | 'info') => void }) {
  const checks = publishChecks(detail);
  const done = checks.filter((c) => c.done).length;
  const percent = Math.round((done / checks.length) * 100);
  const blocking = checks.filter((c) => c.required && !c.done).length;
  return (
    <Paper variant="outlined" component="section" aria-labelledby="checklist-title" sx={{ p: { xs: 2, sm: 2.5 }, mb: 3 }} data-testid="publish-checklist">
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' }, mb: 1.5 }}>
        <Box sx={{ flex: 1 }}>
          <Typography id="checklist-title" variant="h5" component="h2">
            Prêt à publier ? {done} / {checks.length}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {blocking > 0
              ? 'Les points marqués « obligatoire » doivent être faits pour publier ; les autres rendent la page du cours plus convaincante.'
              : done === checks.length
                ? 'Tout y est : la page du cours est complète.'
                : 'Vous pouvez publier. Les points restants rendent la page du cours plus convaincante.'}
          </Typography>
        </Box>
        <Box sx={{ width: { xs: '100%', sm: 220 } }}>
          <LinearProgress variant="determinate" value={percent} aria-label={`Préparation du cours : ${percent} %`} color={blocking > 0 ? 'warning' : 'primary'} />
        </Box>
      </Stack>
      <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, columnGap: 3, rowGap: 0.5 }}>
        {checks.map((c) => (
          <Stack component="li" key={c.label} direction="row" spacing={1} sx={{ alignItems: 'center', minHeight: 36 }}>
            {c.done ? (
              <CheckCircle fontSize="small" color="success" aria-hidden />
            ) : (
              <RadioButtonUnchecked fontSize="small" sx={{ color: c.required ? 'warning.main' : 'text.secondary' }} aria-hidden />
            )}
            <Typography sx={{ flex: 1, color: c.done ? 'text.secondary' : 'text.primary' }}>
              {c.label}
              {!c.done && c.required && (
                <Typography component="span" variant="body2" sx={{ color: 'warning.dark', fontWeight: 600, ml: 0.75 }}>
                  obligatoire
                </Typography>
              )}
              <Box component="span" sx={visuallyHidden}>
                {c.done ? ' : fait' : ' : à faire'}
              </Box>
            </Typography>
            {!c.done && (
              <Button size="small" onClick={() => onOpenTab(c.tab)}>
                {c.tab === 'info' ? 'Compléter' : 'Programme'}
              </Button>
            )}
          </Stack>
        ))}
      </Box>
    </Paper>
  );
}
