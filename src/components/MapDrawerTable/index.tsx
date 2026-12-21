import { type JSX, type ReactNode } from 'react';

import { Typography } from '@mui/material';

import Link from '../common/Link';
import './styles.scss';

export type MapDrawerTableRow = {
  key: string;
  value: ReactNode;
  url?: string;
};

type MapDrawerTableProps = {
  header?: string;
  overline?: string;
  rows: MapDrawerTableRow[];
  stripedRows?: boolean;
  subheader?: string;
  subheaderUrl?: string;
};

const MapDrawerTable = ({
  header,
  overline,
  rows,
  stripedRows = true,
  subheader,
  subheaderUrl,
}: MapDrawerTableProps): JSX.Element => {
  return (
    <table className={`map-drawer-table${stripedRows ? ' map-drawer-table--striped' : ''}`}>
      {header && (
        <thead>
          <tr>
            <th colSpan={2}>
              {overline && <div className='map-drawer-table--overline'>{overline}</div>}
              <div style={{ display: 'flex', flexDirection: 'row' }}>
                {header}
                {subheader && (
                  <div style={{ marginLeft: '10px' }}>
                    {subheaderUrl ? (
                      <Link fontSize={'14px'} fontWeight={400} lineHeight={'20px'} to={subheaderUrl}>
                        {subheader}
                      </Link>
                    ) : (
                      <Typography
                        sx={{
                          fontSize: '14px',
                          fontWeight: 400,
                          lineHeight: '20px',
                        }}
                      >
                        {subheader}
                      </Typography>
                    )}
                  </div>
                )}
              </div>
            </th>
          </tr>
        </thead>
      )}
      <tbody>
        {rows.map((row, idx) => (
          <tr key={`row-${idx}`}>
            <td>{row.key}</td>
            <td>{row.url ? <a href={row.url}>{row.value}</a> : row.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

export default MapDrawerTable;
