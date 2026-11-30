import { Alert, Box, Button, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { parseApiError } from '../../api/client';
import { liveClassApi } from '../../api/liveClasses';
import { ErrorState, Loading } from '../QueryState';
import { LiveClassList } from './LiveClassList';

const DURATIONS = [30, 45, 60, 90, 120];

/** Default start: tomorrow at 18:00 local time, as a datetime-local value. */
function tomorrowEvening(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(18, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T18:00`;
}

/** "Classes virtuelles" tab of the course editor: schedule a video session, see and cancel the upcoming ones. */
export function CourseLiveClassesTab({ courseId }: { courseId: number }) {
  const queryClient = useQueryClient();
  const sessions = useQuery({ queryKey: ['live-classes', courseId], queryFn: () => liveClassApi.forCourse(courseId) });
  const [title, setTitle] = useState('');
  const [startsAt, setStartsAt] = useState(tomorrowEvening);
  const [duration, setDuration] = useState(60);
  const [description, setDescription] = useState('');
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['live-classes', courseId] });
    void queryClient.invalidateQueries({ queryKey: ['my-live-classes'] });
  };
  const schedule = useMutation({
    mutationFn: () =>
      liveClassApi.schedule(courseId, { title, description: description.trim() || null, startsAt: new Date(startsAt).toISOString(), durationMinutes: duration }),
    onSuccess: () => {
      setTitle('');
      setDescription('');
      refresh();
    },
  });
  const cancel = useMutation({ mutationFn: liveClassApi.cancel, onSuccess: refresh });

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', xl: '2fr 3fr' }, gap: 3, alignItems: 'start' }}>
      <Paper
        variant="outlined"
        component="form"
        aria-labelledby="schedule-title"
        sx={{ p: { xs: 2, sm: 2.5 } }}
        onSubmit={(e) => {
          e.preventDefault();
          schedule.mutate();
        }}
      >
        <Typography id="schedule-title" variant="h5" component="h2" sx={{ mb: 0.5 }}>
          Planifier une classe virtuelle
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Une séance en visio (Jitsi Meet). Les inscrits sont prévenus et la retrouvent sur leur tableau de bord ; le lien
          s’active 15 minutes avant le début.
        </Typography>
        <Stack spacing={2}>
          <TextField label="Titre" value={title} onChange={(e) => setTitle(e.target.value)} required slotProps={{ htmlInput: { maxLength: 200 } }} data-testid="live-class-title" />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label="Date et heure" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} required slotProps={{ inputLabel: { shrink: true } }} />
            <TextField select label="Durée" value={duration} onChange={(e) => setDuration(Number(e.target.value))} sx={{ minWidth: 140 }}>
              {DURATIONS.map((d) => (
                <MenuItem key={d} value={d}>
                  {d} min
                </MenuItem>
              ))}
            </TextField>
          </Stack>
          <TextField label="Programme (facultatif)" value={description} onChange={(e) => setDescription(e.target.value)} multiline minRows={2} slotProps={{ htmlInput: { maxLength: 2000 } }} />
          {schedule.isError && <Alert severity="error">{parseApiError(schedule.error).message}</Alert>}
          {schedule.isSuccess && <Alert severity="success">Classe planifiée : les inscrits ont été prévenus.</Alert>}
          <Button type="submit" variant="contained" disabled={schedule.isPending || !title.trim() || !startsAt} sx={{ alignSelf: 'flex-start' }} data-testid="schedule-live-class">
            Planifier
          </Button>
        </Stack>
      </Paper>
      <Box>
        <Typography variant="h5" component="h2" sx={{ mb: 1.5 }}>
          À venir
        </Typography>
        {sessions.isLoading && <Loading />}
        {sessions.isError && <ErrorState error={sessions.error} onRetry={() => sessions.refetch()} />}
        {sessions.data?.length === 0 && <Typography color="text.secondary">Aucune classe virtuelle planifiée.</Typography>}
        {sessions.data && sessions.data.length > 0 && (
          <LiveClassList
            items={sessions.data}
            showCourse={false}
            action={(c) => (
              <Button color="error" size="small" onClick={() => cancel.mutate(c.id)} disabled={cancel.isPending} aria-label={`Annuler la classe « ${c.title} »`}>
                Annuler
              </Button>
            )}
          />
        )}
        {cancel.isError && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {parseApiError(cancel.error).message}
          </Alert>
        )}
      </Box>
    </Box>
  );
}
