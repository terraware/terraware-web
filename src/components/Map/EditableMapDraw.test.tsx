import { useState } from 'react';

import { rs } from '@rstest/core';
import { render, screen } from '@testing-library/react';

import EditableMapDraw, { MapEditorMode } from './EditableMapDraw';

const handlers: Record<string, (event: unknown) => void> = {};
const map = {
  getContainer: () => undefined,
  loaded: () => true,
  off: () => undefined,
  on: (type: string, handler: (event: unknown) => void) => {
    handlers[type] = handler;
  },
};
const draw = { getAll: () => ({ type: 'FeatureCollection', features: [] }) };

rs.mock('react-map-gl/mapbox', () => ({
  useControl: (onCreate: (context: { map: unknown }) => unknown) => {
    useState(() => onCreate({ map }));
    return draw;
  },
}));

const Editor = () => {
  const [mode, setMode] = useState<MapEditorMode>();
  return (
    <>
      <EditableMapDraw setMode={setMode} />
      <p>{mode}</p>
    </>
  );
};

describe('EditableMapDraw', () => {
  it('reports that a boundary is being drawn before another click can be handled', () => {
    render(<Editor />);
    expect(screen.getByText('NoBoundary')).toBeInTheDocument();

    // outside act, so that only what the handler renders synchronously is visible
    handlers['draw.modechange']({ mode: 'draw_polygon' });

    expect(screen.getByText('CreatingBoundary')).toBeInTheDocument();
  });
});
