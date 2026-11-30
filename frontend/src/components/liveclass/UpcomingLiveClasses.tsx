import { Box, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { liveClassApi } from '../../api/liveClasses';
import { LiveClassList } from './LiveClassList';

/** Dashboard block: the next virtual classes of the courses taught or followed; nothing when there are none. */
export function UpcomingLiveClasses() {
  const sessions = useQuery({ queryKey: ['my-live-classes'], queryFn: liveClassApi.mine, refetchInterval: 60_000 });
  if (!sessions.data || sessions.data.length === 0) return null;
  return (
    <Box component="section" id="classes" aria-labelledby="classes-title" sx={{ mb: 3, scrollMarginTop: 80 }}>
      <Typography id="classes-title" variant="h4" component="h2" sx={{ mb: 1.5 }}>
        Classes virtuelles à venir
      </Typography>
      <LiveClassList items={sessions.data} />
    </Box>
  );
}
