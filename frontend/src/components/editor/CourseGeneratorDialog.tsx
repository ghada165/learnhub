import AutoAwesome from '@mui/icons-material/AutoAwesome';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormLabel,
  IconButton,
  LinearProgress,
  MenuItem,
  Paper,
  Slider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { parseApiError } from '../../api/client';
import { trainerApi, type CourseOutline } from '../../api/courses';
import { LEVEL_LABELS, plural } from '../../lib/format';
import type { CourseLevel } from '../../types/course';

const LEVELS: CourseLevel[] = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];

/**
 * "Créer avec l'IA": a topic, an audience and a level give a proposed plan (modules, lessons, objectives).
 * The trainer edits titles and removes what doesn't fit, then a DRAFT course is created with a starting text
 * per lesson. Nothing is saved before "Créer le brouillon".
 */
export function CourseGeneratorDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [topic, setTopic] = useState('');
  const [audience, setAudience] = useState('');
  const [level, setLevel] = useState<CourseLevel>('BEGINNER');
  const [modules, setModules] = useState(3);
  const [notes, setNotes] = useState('');
  const [outline, setOutline] = useState<CourseOutline | null>(null);
  const [elapsed, setElapsed] = useState(0);

  const propose = useMutation({
    mutationFn: () => trainerApi.outline({ topic, audience: audience.trim() || null, level, modules, notes: notes.trim() || null }),
    onSuccess: setOutline,
  });
  const create = useMutation({
    mutationFn: (o: CourseOutline) => trainerApi.createFromOutline(o),
    onSuccess: (course) => {
      void queryClient.invalidateQueries({ queryKey: ['trainer-courses'] });
      void queryClient.invalidateQueries({ queryKey: ['trainer-dashboard'] });
      navigate(`/studio/courses/${course.summary.id}`);
    },
  });

  useEffect(() => {
    if (!propose.isPending) return;
    const started = Date.now();
    const timer = window.setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [propose.isPending]);

  const close = () => {
    if (propose.isPending || create.isPending) return;
    setOutline(null);
    propose.reset();
    create.reset();
    onClose();
  };
  const edit = (change: (o: CourseOutline) => CourseOutline) => setOutline((o) => (o ? change(o) : o));
  const lessonCount = outline?.modules.reduce((n, m) => n + m.lessons.length, 0) ?? 0;

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="md" aria-labelledby="course-generator-title">
      <DialogTitle id="course-generator-title" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <AutoAwesome color="primary" aria-hidden /> Créer un cours avec l’IA
      </DialogTitle>
      <DialogContent dividers>
        {!outline ? (
          <Stack spacing={2.5}>
            <Typography color="text.secondary">
              Décrivez le cours : l’IA propose un plan (modules, leçons, objectifs). Vous le modifiez, puis un brouillon est
              créé avec un texte de départ pour chaque leçon. Rien n’est publié.
            </Typography>
            <TextField
              label="Sujet du cours"
              placeholder="Ex. : Les bases de SQL pour analyser des données"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              required
              autoFocus
              disabled={propose.isPending}
              slotProps={{ htmlInput: { maxLength: 200 } }}
              data-testid="generator-topic"
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="Public (facultatif)"
                placeholder="Ex. : étudiants en gestion"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                disabled={propose.isPending}
                slotProps={{ htmlInput: { maxLength: 300 } }}
              />
              <TextField select label="Niveau" value={level} onChange={(e) => setLevel(e.target.value as CourseLevel)} disabled={propose.isPending} sx={{ minWidth: 200 }}>
                {LEVELS.map((l) => (
                  <MenuItem key={l} value={l}>
                    {LEVEL_LABELS[l]}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
            <Box>
              <FormLabel id="generator-modules">Nombre de modules : {modules}</FormLabel>
              <Slider
                aria-labelledby="generator-modules"
                value={modules}
                onChange={(_, v) => setModules(v as number)}
                min={2}
                max={6}
                step={1}
                marks
                disabled={propose.isPending}
                sx={{ maxWidth: 320, display: 'block' }}
              />
            </Box>
            <TextField
              label="Précisions (facultatif)"
              placeholder="Ex. : beaucoup d’exemples concrets, finir par un mini-projet"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              multiline
              minRows={2}
              disabled={propose.isPending}
              slotProps={{ htmlInput: { maxLength: 500 } }}
            />
            {propose.isPending && (
              <Box role="status">
                <LinearProgress sx={{ mb: 1 }} />
                <Typography variant="body2" color="text.secondary">
                  Rédaction du plan… {elapsed} s. Avec le modèle local, comptez une à deux minutes.
                </Typography>
              </Box>
            )}
            {propose.isError && <Alert severity="error">{parseApiError(propose.error).message}</Alert>}
          </Stack>
        ) : (
          <Stack spacing={2.5} data-testid="generated-outline">
            <Alert severity="info">
              Plan proposé par une IA{outline.model ? ` (${outline.model})` : ''} : modifiez les titres, retirez ce qui ne convient pas.
              Vous compléterez ensuite le contenu de chaque leçon.
            </Alert>
            <TextField label="Titre du cours" value={outline.title} onChange={(e) => edit((o) => ({ ...o, title: e.target.value }))} slotProps={{ htmlInput: { maxLength: 200 } }} />
            <TextField
              label="Résumé"
              value={outline.shortDescription ?? ''}
              onChange={(e) => edit((o) => ({ ...o, shortDescription: e.target.value }))}
              slotProps={{ htmlInput: { maxLength: 500 } }}
            />
            {outline.objectives.length > 0 && (
              <Box>
                <Typography sx={{ fontWeight: 600, mb: 0.5 }}>Objectifs</Typography>
                <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                  {outline.objectives.map((o) => (
                    <li key={o}>
                      <Typography>{o}</Typography>
                    </li>
                  ))}
                </Box>
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mt: 1 }}>
                  {outline.skills.map((s) => (
                    <Chip key={s} label={s} size="small" variant="outlined" />
                  ))}
                </Stack>
              </Box>
            )}
            <Stack component="ol" spacing={1.5} sx={{ listStyle: 'none', p: 0, m: 0 }}>
              {outline.modules.map((m, mi) => (
                <Paper component="li" key={mi} variant="outlined" sx={{ p: 2 }}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
                    <Typography variant="body2" color="text.secondary" sx={{ flexShrink: 0 }}>
                      Module {mi + 1}
                    </Typography>
                    <TextField
                      size="small"
                      value={m.title}
                      onChange={(e) => edit((o) => ({ ...o, modules: o.modules.map((x, i) => (i === mi ? { ...x, title: e.target.value } : x)) }))}
                      slotProps={{ htmlInput: { 'aria-label': `Titre du module ${mi + 1}`, maxLength: 200 } }}
                    />
                    <IconButton
                      onClick={() => edit((o) => ({ ...o, modules: o.modules.filter((_, i) => i !== mi) }))}
                      disabled={outline.modules.length === 1}
                      aria-label={`Retirer le module ${mi + 1}`}
                    >
                      <DeleteOutlined />
                    </IconButton>
                  </Stack>
                  <Stack component="ul" spacing={1} sx={{ listStyle: 'none', p: 0, m: 0, pl: { sm: 4 } }}>
                    {m.lessons.map((l, li) => (
                      <Stack component="li" key={li} direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <TextField
                            size="small"
                            value={l.title}
                            onChange={(e) =>
                              edit((o) => ({
                                ...o,
                                modules: o.modules.map((x, i) =>
                                  i === mi ? { ...x, lessons: x.lessons.map((y, j) => (j === li ? { ...y, title: e.target.value } : y)) } : x,
                                ),
                              }))
                            }
                            slotProps={{ htmlInput: { 'aria-label': `Leçon ${li + 1} du module ${mi + 1}`, maxLength: 200 } }}
                          />
                          {l.summary && (
                            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                              {l.summary}
                            </Typography>
                          )}
                        </Box>
                        <IconButton
                          size="small"
                          onClick={() =>
                            edit((o) => ({ ...o, modules: o.modules.map((x, i) => (i === mi ? { ...x, lessons: x.lessons.filter((_, j) => j !== li) } : x)) }))
                          }
                          disabled={m.lessons.length === 1}
                          aria-label={`Retirer la leçon ${l.title}`}
                        >
                          <DeleteOutlined fontSize="small" />
                        </IconButton>
                      </Stack>
                    ))}
                  </Stack>
                </Paper>
              ))}
            </Stack>
            {create.isError && <Alert severity="error">{parseApiError(create.error).message}</Alert>}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        {!outline ? (
          <>
            <Button onClick={close} disabled={propose.isPending}>
              Annuler
            </Button>
            <Button
              variant="contained"
              startIcon={<AutoAwesome />}
              onClick={() => {
                setElapsed(0);
                propose.mutate();
              }}
              disabled={propose.isPending || topic.trim().length < 3}
              data-testid="generator-propose"
            >
              Proposer un plan
            </Button>
          </>
        ) : (
          <>
            <Button onClick={() => setOutline(null)} disabled={create.isPending}>
              Recommencer
            </Button>
            <Button
              variant="contained"
              onClick={() => create.mutate(outline)}
              disabled={create.isPending || !outline.title.trim() || outline.modules.some((m) => !m.title.trim() || m.lessons.some((l) => !l.title.trim()))}
              data-testid="generator-create"
            >
              Créer le brouillon · {plural(outline.modules.length, 'module')}, {plural(lessonCount, 'leçon')}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
