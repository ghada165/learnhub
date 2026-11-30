import AutoAwesome from '@mui/icons-material/AutoAwesome';
import Add from '@mui/icons-material/Add';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import PersonSearchOutlined from '@mui/icons-material/PersonSearchOutlined';
import QuestionAnswerOutlined from '@mui/icons-material/QuestionAnswerOutlined';
import { visuallyHidden } from '../../lib/a11y';
import {
  Box,
  Button,
  Link,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { dashboardApi } from '../../api/dashboard';
import { qaApi } from '../../api/qa';
import { tokens } from '../../theme/theme';
import { AttentionCard } from './AttentionCard';
import { UpcomingLiveClasses } from '../liveclass/UpcomingLiveClasses';
import { formatDate, formatPercent, formatPrice, formatRelative } from '../../lib/format';
import { usePaymentConfig } from '../../lib/usePaymentConfig';
import { useSubscription } from '../../realtime/RealtimeProvider';
import type { TrainerDashboard as TrainerDashboardData } from '../../types/dashboard';
import { StatusChip } from '../course/CourseChips';
import { ErrorState, Loading } from '../QueryState';
import { NotificationFeed } from './NotificationFeed';
import { StatGrid, StatTile } from './StatTile';
import { WeeklyBarChart } from './WeeklyBarChart';

const pct = (value: number | null) => (value === null ? '–' : formatPercent(value));

/** Refreshes the dashboard when something happens in one of the courses (lesson completed, quiz sent...). */
function CourseActivityListener({ courseId, onActivity }: { courseId: number; onActivity: () => void }) {
  useSubscription(`/topic/courses/${courseId}/activity`, onActivity);
  return null;
}

/** Trainer home: a welcome band with the key figures and shortcuts, what needs doing, then how each course is doing. */
export function TrainerDashboard({ firstName }: { firstName: string }) {
  const dashboard = useQuery({ queryKey: ['trainer-dashboard'], queryFn: dashboardApi.trainer });
  const config = usePaymentConfig();
  const t = dashboard.data?.totals;

  return (
    <Box sx={{ maxWidth: 1150 }}>
      <Paper
        sx={{
          p: { xs: 3, md: 4 },
          mb: 3,
          borderRadius: '20px',
          color: '#F4F7F6',
          background: `linear-gradient(135deg, ${tokens.ink} 0%, #1D4A3C 65%, ${tokens.green} 100%)`,
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <Box aria-hidden sx={{ position: 'absolute', right: -70, bottom: -90, width: 260, height: 260, borderRadius: '50%', border: `30px solid ${tokens.saffron}`, opacity: 0.15 }} />
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ justifyContent: 'space-between', alignItems: { md: 'flex-start' }, position: 'relative' }}>
          <Box>
            <Typography sx={{ color: tokens.saffron, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', fontSize: '0.8rem' }}>
              Espace formateur
            </Typography>
            <Typography variant="h2" component="h1" data-testid="dashboard-title" sx={{ color: 'inherit', mb: 0.5 }}>
              Bonjour {firstName}
            </Typography>
            <Typography sx={{ color: 'rgba(244,247,246,0.75)' }}>Vos cours et vos apprenants, mis à jour en direct.</Typography>
          </Box>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', flexShrink: 0 }}>
            <Button variant="contained" color="secondary" startIcon={<Add />} component={RouterLink} to="/studio?new=1" data-testid="dashboard-new-course">
              Nouveau cours
            </Button>
            <Button
              variant="outlined"
              startIcon={<AutoAwesome />}
              component={RouterLink}
              to="/studio?new=ai"
              sx={{ color: '#F4F7F6', borderColor: 'rgba(244,247,246,0.5)', '&:hover': { borderColor: '#F4F7F6', bgcolor: 'rgba(244,247,246,0.08)' } }}
            >
              Créer avec l’IA
            </Button>
            <Button
              variant="outlined"
              startIcon={<QuestionAnswerOutlined />}
              component={RouterLink}
              to="/studio/questions"
              sx={{ color: '#F4F7F6', borderColor: 'rgba(244,247,246,0.5)', '&:hover': { borderColor: '#F4F7F6', bgcolor: 'rgba(244,247,246,0.08)' } }}
            >
              Questions
            </Button>
          </Stack>
        </Stack>
        {t && (
          <Box
            component="dl"
            sx={{ m: 0, mt: 3.5, display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, auto)' }, justifyContent: 'start', columnGap: 7, rowGap: 2, position: 'relative' }}
          >
            <Headline label="Apprenants" value={String(t.learners)} />
            <Headline label="Progression moyenne" value={pct(t.averageProgress)} />
            <Headline label="Cours terminés" value={String(t.completions)} />
            <Headline label="Ventes" value={formatPrice(t.revenueCents, config.data?.currency)} />
          </Box>
        )}
      </Paper>

      {dashboard.isLoading && <Loading />}
      {dashboard.isError && <ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} />}
      {dashboard.data && dashboard.data.totals.courses > 0 && <TodoPanel data={dashboard.data} />}
      <UpcomingLiveClasses />
      {dashboard.data && <TrainerDashboardContent data={dashboard.data} />}
    </Box>
  );
}

function Headline({ label, value }: { label: string; value: string }) {
  // dt before dd in the markup, the figure above its label on screen
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column-reverse' }}>
      <Box component="dt" sx={{ color: 'rgba(244,247,246,0.75)', fontSize: '0.9rem' }}>
        {label}
      </Box>
      <Box component="dd" sx={{ m: 0, fontFamily: '"Bricolage Grotesque", sans-serif', fontWeight: 700, fontSize: { xs: '1.6rem', md: '2rem' }, lineHeight: 1.15 }}>
        {value}
      </Box>
    </Box>
  );
}

/** "À faire": unanswered questions, learners to nudge, drafts to finish. */
function TodoPanel({ data }: { data: TrainerDashboardData }) {
  const questions = useQuery({ queryKey: ['questions-inbox', false], queryFn: () => qaApi.inbox(true) });
  const drafts = data.courses.filter((c) => c.status === 'DRAFT');
  const itemSx = { py: 1, '&:not(:last-of-type)': { borderBottom: 1, borderColor: 'divider' } } as const;
  return (
    <Box component="section" aria-labelledby="todo-title" sx={{ mb: 3 }}>
      <Typography id="todo-title" variant="h4" component="h2" sx={{ mb: 1.5 }}>
        À faire
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 2.5 }}>
        <AttentionCard
          icon={<QuestionAnswerOutlined />}
          title="Questions sans réponse"
          count={questions.data?.length}
          empty="Tous vos apprenants ont une réponse."
          link="/studio/questions"
          linkLabel="Répondre"
        >
          {questions.data?.slice(0, 3).map((q) => (
            <Box component="li" key={q.questionId} sx={itemSx}>
              <Typography sx={{ fontWeight: 600 }} noWrap>
                {q.title}
              </Typography>
              <Typography variant="body2" color="text.secondary" noWrap>
                {q.authorName}, {formatRelative(q.createdAt)}
              </Typography>
            </Box>
          ))}
        </AttentionCard>
        <AttentionCard
          icon={<PersonSearchOutlined />}
          title="Apprenants à relancer"
          count={data.inactiveLearners.length}
          empty="Tous vos apprenants sont actifs."
          link="#relancer"
          linkLabel="Voir la liste"
        >
          {data.inactiveLearners.slice(0, 3).map((l) => (
            <Box component="li" key={`${l.learnerEmail}-${l.courseId}`} sx={itemSx}>
              <Typography sx={{ fontWeight: 600 }} noWrap>
                {l.learnerName}
              </Typography>
              <Typography variant="body2" color="text.secondary" noWrap>
                {formatPercent(l.progressPercent)} de « {l.courseTitle} »
              </Typography>
            </Box>
          ))}
        </AttentionCard>
        <AttentionCard
          icon={<EditNoteOutlined />}
          title="Cours en brouillon"
          count={drafts.length}
          empty="Tous vos cours sont publiés."
          link="/studio"
          linkLabel="Mes formations"
        >
          {drafts.slice(0, 3).map((c) => (
            <Box component="li" key={c.id} sx={itemSx}>
              <Link component={RouterLink} to={`/studio/courses/${c.id}`} sx={{ fontWeight: 600 }} noWrap>
                {c.title}
              </Link>
              <Typography variant="body2" color="text.secondary">
                Vérifiez la liste avant publication
              </Typography>
            </Box>
          ))}
        </AttentionCard>
      </Box>
    </Box>
  );
}

/**
 * Shared with the admin dashboard, which shows every course and has its own totals and charts
 * ({@code courseTablesOnly}).
 */
export function TrainerDashboardContent({
  data,
  courseTablesOnly = false,
}: {
  data: TrainerDashboardData;
  courseTablesOnly?: boolean;
}) {
  const queryClient = useQueryClient();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  // Several events can arrive together (quiz sent + course completed): refresh once.
  const refresh = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void queryClient.invalidateQueries({ queryKey: ['trainer-dashboard'] }), 800);
  };
  const t = data.totals;
  const config = usePaymentConfig();

  if (t.courses === 0) {
    return (
      <Paper variant="outlined" sx={{ p: 3 }}>
        <Typography variant="h4" component="p" sx={{ mb: 1 }}>
          Créez votre premier cours
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Les statistiques de vos cours et de vos apprenants s'afficheront ici.
        </Typography>
        <Button variant="contained" component={RouterLink} to="/studio">
          Mes formations
        </Button>
      </Paper>
    );
  }

  return (
    <>
      {data.courses.map((c) => (
        <CourseActivityListener key={c.id} courseId={c.id} onActivity={refresh} />
      ))}

      {!courseTablesOnly && (
        <StatGrid columns={4}>
          <StatTile label="Cours publiés" value={`${t.publishedCourses} / ${t.courses}`} />
          <StatTile label="Inscriptions" value={t.enrollments} detail={`${t.learners} apprenant${t.learners > 1 ? 's' : ''} différent${t.learners > 1 ? 's' : ''}`} />
          <StatTile label="Quiz réussis" value={pct(t.quizPassRate)} detail="des tentatives" />
          <StatTile label="Cours vendus" value={t.sales} detail={formatPrice(t.revenueCents, config.data?.currency)} />
        </StatGrid>
      )}

      {!courseTablesOnly && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '3fr 2fr' }, gap: 3, mt: 3, alignItems: 'start' }}>
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
            <WeeklyBarChart title="Inscriptions par semaine" unit="inscriptions" data={data.enrollmentsPerWeek} />
          </Paper>
          <NotificationFeed limit={6} />
        </Box>
      )}

      <Typography variant="h4" component="h2" sx={{ mt: 4, mb: 2 }}>
        {courseTablesOnly ? 'Tous les cours' : 'Vos cours'}
      </Typography>
      <TableContainer component={Paper} variant="outlined">
        <Table size="small" aria-label="Statistiques par cours">
          <TableHead>
            <TableRow>
              <TableCell>Cours</TableCell>
              <TableCell align="right">Inscrits</TableCell>
              <TableCell align="right">Actifs 7 j</TableCell>
              <TableCell align="right">Progression moy.</TableCell>
              <TableCell align="right">Terminé</TableCell>
              <TableCell align="right">Quiz réussis</TableCell>
              <TableCell sx={{ position: 'relative' }}>
                <Box component="span" sx={visuallyHidden}>
                  Statistiques
                </Box>
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {data.courses.map((c) => (
              <TableRow key={c.id} hover>
                <TableCell>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <Link component={RouterLink} to={`/studio/courses/${c.id}?tab=learners`} sx={{ fontWeight: 600 }}>
                      {c.title}
                    </Link>
                    {c.status !== 'PUBLISHED' && <StatusChip status={c.status} />}
                  </Stack>
                </TableCell>
                <TableCell align="right">{c.enrollments}</TableCell>
                <TableCell align="right">{c.activeLast7Days}</TableCell>
                <TableCell align="right">{pct(c.averageProgress)}</TableCell>
                <TableCell align="right">{pct(c.completionRate)}</TableCell>
                <TableCell align="right">{pct(c.quizPassRate)}</TableCell>
                <TableCell align="right">
                  <Button size="small" component={RouterLink} to={`/studio/courses/${c.id}?tab=stats`} startIcon={<InsightsOutlined />}>
                    Statistiques
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Typography variant="h4" component="h2" id="relancer" sx={{ mt: 4, mb: 0.5, scrollMarginTop: 80 }}>
        Apprenants à relancer
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Inscrits à un cours non terminé, sans activité depuis plus de 7 jours.
      </Typography>
      {data.inactiveLearners.length === 0 ? (
        <Typography color="text.secondary">Personne pour le moment : tous vos apprenants sont actifs.</Typography>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small" aria-label="Apprenants inactifs">
            <TableHead>
              <TableRow>
                <TableCell>Apprenant</TableCell>
                <TableCell>Cours</TableCell>
                <TableCell align="right">Progression</TableCell>
                <TableCell>Dernière visite</TableCell>
                <TableCell sx={{ position: 'relative' }}>
                  <Box component="span" sx={visuallyHidden}>Actions</Box>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.inactiveLearners.map((l) => (
                <TableRow key={`${l.learnerEmail}-${l.courseId}`}>
                  <TableCell>{l.learnerName}</TableCell>
                  <TableCell>{l.courseTitle}</TableCell>
                  <TableCell align="right">{formatPercent(l.progressPercent)}</TableCell>
                  <TableCell>{l.lastAccessedAt ? formatDate(l.lastAccessedAt) : 'Jamais'}</TableCell>
                  <TableCell align="right">
                    <Button
                      size="small"
                      href={`mailto:${l.learnerEmail}?subject=${encodeURIComponent(`Votre cours « ${l.courseTitle} »`)}`}
                    >
                      Écrire
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </>
  );
}
