import { Grid, Typography, useTheme } from '@mui/material';
import { useDeviceInfo } from '@terraware/web-components/utils';

import { ToDoItem } from 'src/types/ProjectToDo';

import ToDoCta from './ToDoCta';
import ToDoDate from './ToDoDate';
import ToDoStatusBadge from './ToDoStatusBadge';

interface ToDoRowProps {
  toDo: ToDoItem;
}

const ToDoRow = ({ toDo }: ToDoRowProps) => {
  const theme = useTheme();

  const { isTablet, isMobile } = useDeviceInfo();

  const wrap = () => {
    if (isMobile || isTablet) {
      return 'wrap';
    }
    return 'nowrap';
  };

  const gridSize = () => {
    if (isMobile || isTablet) {
      return 12;
    }
    return 'auto';
  };

  const whiteSpace = () => {
    if (isMobile || isTablet) {
      return 'pre-line';
    }
    return 'nowrap';
  };

  const marginLeft = () => {
    if (isMobile || isTablet) {
      return 0;
    }
    return 'auto';
  };

  return (
    <Grid
      container
      columnSpacing={theme.spacing(2)}
      sx={{
        marginTop: theme.spacing(2),
        alignItems: 'center',
        justifyContent: 'flex-start',
        flexWrap: wrap(),
      }}
    >
      <Grid
        size={gridSize()}
        sx={{
          flexGrow: 0,
        }}
      >
        <ToDoStatusBadge status={toDo.getBadge()} />
      </Grid>
      <Grid
        size={gridSize()}
        sx={{
          flexGrow: 0,
        }}
      >
        <ToDoDate toDo={toDo} />
      </Grid>
      <Grid
        sx={{
          flexBasis: 'content',
          flexGrow: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        <Typography
          sx={{
            display: 'inline',
            fontSize: '16px',
            fontWeight: 600,
            lineHeight: '24px',
            paddingInlineEnd: theme.spacing(2),
            whiteSpace: 'nowrap',
          }}
        >
          {toDo.getType()}
        </Typography>
        <Typography
          component={'p'}
          sx={{
            display: 'inline',
            fontSize: '16px',
            fontWeight: 500,
            lineHeight: '24px',
            whiteSpace: whiteSpace(),
          }}
        >
          {toDo.getTitle()}
        </Typography>
      </Grid>
      <Grid
        size={gridSize()}
        sx={{
          flexGrow: 0,
          marginLeft: marginLeft(),
        }}
      >
        <ToDoCta toDo={toDo} />
      </Grid>
    </Grid>
  );
};

export default ToDoRow;
