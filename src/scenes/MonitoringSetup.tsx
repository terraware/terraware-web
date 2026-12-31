import { useState } from 'react';

import { Box, Typography, useTheme } from '@mui/material';
import { Button } from '@terraware/web-components';

import Page from 'src/components/Page';
import Card from 'src/components/common/Card';
import { useDocLinks } from 'src/docLinks';
import { useLocalization } from 'src/providers';

const MonitoringSetup = () => {
  const { strings } = useLocalization();
  const theme = useTheme();
  const docLinks = useDocLinks();
  const [step, setStep] = useState(0);
  const cards = [strings.YOUR_SITE_DIVIDED_UP, strings.HOW_PLOTS_WORK, strings.SOME_PLOTS_STAY_SOME_MOVE];
  const mapDescriptions = [
    strings.EXAMPLE_MAP_STRATA_AND_SUBSTRATA,
    strings.EXAMPLE_MAP_HIGHLIGHTED_PLOTS,
    strings.EXAMPLE_MAP_PERMANENT_AND_ROTATING_PLOTS,
  ];
  const plots = [
    [117, 75, false],
    [80, 110, true],
    [160, 185, false],
    [80, 235, false],
    [145, 300, false],
    [120, 350, false],
    [300, 60, false],
    [315, 95, false],
    [235, 165, false],
    [305, 260, false],
    [225, 280, true],
    [270, 330, true],
  ] as const;
  const substrata = [
    ['A1', '9.5', 110, 100],
    ['A2', '9.5', 105, 215],
    ['A3', '9', 105, 330],
    ['B1', '10', 260, 140],
    ['B2', '10', 205, 305],
    ['B3', '10', 285, 290],
  ] as const;
  const plotKey = (fill: string, border: string) => ({
    display: 'inline-block',
    width: 14,
    height: 14,
    backgroundColor: fill,
    border,
    marginRight: 1,
    verticalAlign: 'middle',
  });

  return (
    <Page title={strings.MONITORING_SETUP}>
      <Card style={{ width: '100%', padding: theme.spacing(5) }}>
        <Box sx={{ maxWidth: 1200, margin: 'auto' }}>
          <Typography component='h2' variant='h5' sx={{ textAlign: 'center', fontWeight: 600 }}>
            {strings.HOW_MONITORING_WORKS}
          </Typography>
          <Typography sx={{ textAlign: 'center', color: 'text.secondary', maxWidth: 800, margin: '16px auto 32px' }}>
            {strings.MONITORING_SAMPLE_EXPLANATION}
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(260px, 1fr) 1.6fr' }, gap: 3 }}>
            <Box
              component='figure'
              sx={{ margin: 0, border: '1px solid', borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}
            >
              <Box sx={{ position: 'relative', backgroundColor: '#eeeae0' }}>
                <Typography
                  sx={{
                    position: 'absolute',
                    top: 12,
                    left: 12,
                    padding: '4px 8px',
                    backgroundColor: '#fff9ed',
                    color: '#985c27',
                    fontWeight: 700,
                  }}
                >
                  {strings.EXAMPLE_ONLY}
                </Typography>
                <svg
                  viewBox='0 0 400 420'
                  width='100%'
                  role='img'
                  aria-label={mapDescriptions[step]}
                  style={{ display: 'block' }}
                >
                  <path d='M36 0 C60 90 14 140 48 220 S35 330 50 420' fill='none' stroke='#d7e8c8' strokeWidth='38' />
                  <path d='M36 0 C60 90 14 140 48 220 S35 330 50 420' fill='none' stroke='#b6dbe7' strokeWidth='20' />
                  <path d='M395 30 Q380 230 340 420' fill='none' stroke='#dfcda7' strokeWidth='8' />
                  <path
                    d='M395 30 Q380 230 340 420'
                    fill='none'
                    stroke='#f8f5e9'
                    strokeWidth='2'
                    strokeDasharray='6 6'
                  />
                  <path
                    d='M95 45 L170 18 L230 28 L285 22 L340 55 L355 120 L345 180 L358 240 L340 310 L300 360 L235 386 L170 392 L110 370 L75 320 L55 220 L65 150 L55 95 Z'
                    fill='#d5e5a7'
                    stroke='#31855a'
                    strokeWidth='3'
                  />
                  <path
                    d='M95 45 L170 18 L230 28 L214 137 L200 252 L170 392 L110 370 L75 320 L55 220 L65 150 L55 95 Z'
                    fill='#a7d6c4'
                    stroke='#31855a'
                    strokeWidth='3'
                  />
                  <path d='M230 28 L214 137 L200 252 L170 392' fill='none' stroke='white' strokeWidth='3' />
                  <path
                    d='M65 150 L212 155 M67 275 L196 278 M212 220 L260 225 L345 180 M260 225 L265 375'
                    fill='none'
                    stroke='#67877a'
                    strokeDasharray='5 5'
                  />
                  {step === 1 && (
                    <path
                      d='M95 45 L170 18 L230 28 L212 155 L65 150 L55 95 Z'
                      fill='#a7d6c4'
                      stroke='#31855a'
                      strokeWidth='4'
                    />
                  )}
                  {substrata.map(([id, area, x, y]) => (
                    <text
                      key={id}
                      x={x}
                      y={y}
                      fontSize='10'
                      fontWeight='600'
                      fill='#415d50'
                      opacity={step === 1 && id !== 'A1' ? 0.45 : 1}
                    >
                      {id} · {strings.formatString(strings.X_HA, area)}
                    </text>
                  ))}
                  {step === 0 && (
                    <g fontSize='12' fontWeight='700' fill='#143c2b' stroke='white' strokeWidth='3' paintOrder='stroke'>
                      <text x='70' y='145'>
                        {strings.EXAMPLE_STRATUM_A}
                      </text>
                      <text x='242' y='88'>
                        {strings.EXAMPLE_STRATUM_B}
                      </text>
                    </g>
                  )}
                  {plots.map(([x, y, rotating], i) => (
                    <rect
                      key={`${x}-${y}`}
                      x={x}
                      y={y}
                      width='11'
                      height='11'
                      fill={
                        step === 2 ? (rotating ? 'white' : '#123c2b') : step === 1 && i < 2 ? '#31855a' : '#ffffff88'
                      }
                      stroke={step === 2 || (step === 1 && i < 2) ? '#123c2b' : '#648a73'}
                      strokeWidth='2'
                      strokeDasharray={step === 2 && rotating ? '3 2' : undefined}
                      opacity={step === 1 && i >= 2 ? 0.55 : 1}
                    />
                  ))}
                  {step === 1 && (
                    <g>
                      <path d='M122 75 L155 45' stroke='#123c2b' />
                      <rect x='151' y='24' width='79' height='21' rx='10' fill='#123c2b' />
                      <text x='190' y='39' textAnchor='middle' fontSize='11' fontWeight='700' fill='white'>
                        30 × 30 m
                      </text>
                    </g>
                  )}
                  <g fill='#31423c' fontSize='9'>
                    <text x='70' y='409'>
                      0
                    </text>
                    <text x='100' y='409'>
                      100 m
                    </text>
                    <rect x='70' y='412' width='20' height='4' />
                    <rect x='90' y='412' width='20' height='4' fill='white' stroke='#31423c' />
                    <path d='M374 398 L380 380 L386 398 L380 394 Z' />
                    <text x='377' y='412'>
                      N
                    </text>
                  </g>
                </svg>
              </Box>
              <Box component='figcaption' sx={{ padding: 2 }}>
                <Typography sx={{ fontWeight: 600 }}>{strings.EXAMPLE_SITE_DETAILS}</Typography>
                <Typography sx={{ color: 'text.secondary', marginTop: 1 }}>
                  {strings.EXAMPLE_PLOT_ASSIGNMENTS}
                </Typography>
              </Box>
            </Box>
            <Box>
              <Box
                aria-live='polite'
                sx={{
                  minHeight: 260,
                  border: '1px solid',
                  borderColor: 'success.main',
                  borderRadius: 2,
                  padding: 3,
                  backgroundColor: 'background.default',
                  '& b': { color: 'text.primary' },
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, marginBottom: 2 }}>
                  <Box
                    aria-hidden='true'
                    sx={{
                      borderRadius: '50%',
                      width: 32,
                      height: 32,
                      display: 'grid',
                      placeItems: 'center',
                      backgroundColor: 'text.primary',
                      color: 'background.paper',
                      flexShrink: 0,
                    }}
                  >
                    {step + 1}
                  </Box>
                  <Typography component='h3' variant='h6' sx={{ fontWeight: 600, flexGrow: 1 }}>
                    {cards[step]}
                  </Typography>
                  <Typography sx={{ color: 'text.secondary' }}>
                    {strings.formatString(strings.PAGINATION_FOOTER, step + 1, cards.length)}
                  </Typography>
                </Box>
                {step === 0 && (
                  <>
                    <Typography sx={{ color: 'text.secondary', marginBottom: 2 }}>
                      {strings.formatString(strings.STRATA_SIMILAR_LAND, <b>{strings.STRATA}</b>)}
                    </Typography>
                    <Typography sx={{ color: 'text.secondary', marginBottom: 2 }}>
                      {strings.formatString(strings.SUBSTRATA_SPLIT_STRATA, <b>{strings.SUBSTRATA}</b>)}
                    </Typography>
                    <Typography sx={{ color: 'text.secondary', fontWeight: 600 }}>
                      {strings.STRATA} · {strings.COLORED_AREAS}
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', marginY: 1 }}>
                      <Typography>
                        <Box component='span' sx={plotKey('#a7d6c4', '2px solid white')} />{' '}
                        <b>{strings.EXAMPLE_STRATUM_A}</b> · 28 ha
                      </Typography>
                      <Typography>
                        <Box component='span' sx={plotKey('#d5e5a7', '2px solid white')} />{' '}
                        <b>{strings.EXAMPLE_STRATUM_B}</b> · 30 ha
                      </Typography>
                    </Box>
                    <Typography sx={{ color: 'text.secondary', fontWeight: 600 }}>
                      {strings.SUBSTRATA} · {strings.SPLIT_BY_DASHED_LINES}
                    </Typography>
                    {['A', 'B'].map((stratum) => (
                      <Box
                        key={stratum}
                        sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, marginTop: 1 }}
                      >
                        <Typography sx={{ fontWeight: 600, width: 20 }}>{stratum}</Typography>
                        {substrata
                          .filter(([id]) => id.startsWith(stratum))
                          .map(([id, area]) => (
                            <Box
                              key={id}
                              sx={{
                                borderRadius: 3,
                                backgroundColor: stratum === 'A' ? '#a7d6c4' : '#d5e5a7',
                                paddingX: 1,
                                fontWeight: 600,
                              }}
                            >
                              {id} · {strings.formatString(strings.X_HA, area)}
                            </Box>
                          ))}
                      </Box>
                    ))}
                  </>
                )}
                {step === 1 && (
                  <>
                    <Typography sx={{ color: 'text.secondary', marginBottom: 2 }}>
                      {strings.formatString(
                        strings.PLOTS_ASSIGNED_AFTER_PLANTING_COMPLETE,
                        <b>{strings.PLANTING_COMPLETE_LABEL}</b>
                      )}
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                      <Typography>
                        <Box component='span' sx={plotKey('#a7d6c4', '2px solid #31855a')} />
                        {strings.SUBSTRATUM_A1}
                      </Typography>
                      <Typography>
                        <Box component='span' sx={plotKey('#31855a', '2px solid #123c2b')} />
                        {strings.PLOTS_IN_A1}
                      </Typography>
                    </Box>
                  </>
                )}
                {step === 2 && (
                  <>
                    <Typography sx={{ color: 'text.secondary', marginBottom: 2 }}>
                      {strings.formatString(
                        strings.PERMANENT_PLOTS_EXPLANATION,
                        <b>{strings.PERMANENT_PLOTS_ABOUT_THREE_IN_FOUR}</b>
                      )}
                    </Typography>
                    <Typography sx={{ color: 'text.secondary', marginBottom: 2 }}>
                      {strings.formatString(
                        strings.ROTATING_PLOTS_EXPLANATION,
                        <b>{strings.ROTATING_PLOTS_ABOUT_ONE_IN_FOUR}</b>
                      )}
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                      <Typography>
                        <Box component='span' sx={plotKey('#123c2b', '2px solid #123c2b')} />
                        {strings.PERMANENT}
                      </Typography>
                      <Typography>
                        <Box component='span' sx={plotKey('white', '2px dashed #123c2b')} />
                        {strings.ROTATING}
                      </Typography>
                    </Box>
                  </>
                )}
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 }}>
                <Button
                  label={strings.PREVIOUS}
                  icon='caretLeft'
                  priority='ghost'
                  disabled={step === 0}
                  onClick={() => setStep(step - 1)}
                />
                <Box aria-hidden='true' sx={{ display: 'flex', gap: 1 }}>
                  {cards.map((card, i) => (
                    <Box
                      key={card}
                      sx={{
                        width: i === step ? 24 : 10,
                        height: 10,
                        borderRadius: 5,
                        backgroundColor: i === step ? 'success.main' : 'divider',
                      }}
                    />
                  ))}
                </Box>
                <Button
                  label={strings.NEXT}
                  rightIcon='caretRight'
                  priority='secondary'
                  disabled={step === cards.length - 1}
                  onClick={() => setStep(step + 1)}
                />
              </Box>
            </Box>
          </Box>
          <Box sx={{ textAlign: 'center', marginTop: 4 }}>
            <a
              href={docLinks.knowledge_base_monitoring}
              target='_blank'
              rel='noreferrer'
              style={{ color: theme.palette.TwClrTxtBrand, fontWeight: 600 }}
            >
              {strings.LEARN_MORE_ABOUT_HOW_MONITORING_WORKS}
            </a>
          </Box>
        </Box>
      </Card>
    </Page>
  );
};

export default MonitoringSetup;
