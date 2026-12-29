import React, { type JSX, useState } from 'react';

import { Box, SxProps } from '@mui/material';
import { Button, DropdownItem, Popover, Tooltip } from '@terraware/web-components';
import { ButtonPriority, ButtonType } from '@terraware/web-components/components/Button/Button';

import strings from 'src/strings';

export type OptionsMenuProps = {
  optionItems: DropdownItem[];
  onOptionItemClick?: (optionItem: DropdownItem) => void;
  itemRenderer?: (optionItem: DropdownItem) => React.ReactNode;
  size?: 'medium' | 'small';
  onOpen?: () => void;
  onClose?: () => void;
  priority?: ButtonPriority;
  sx?: SxProps;
  type?: ButtonType;
  menuAlign?: 'left' | 'center' | 'right';
};

export default function OptionsMenu({
  optionItems,
  onOptionItemClick,
  itemRenderer,
  size,
  onOpen,
  onClose,
  priority,
  sx,
  type,
  menuAlign = 'right',
}: OptionsMenuProps): JSX.Element {
  const [actionMenuAnchorEl, setActionMenuAnchorEl] = useState<HTMLElement | null>(null);

  const handleClickActionMenuButton = (event: React.MouseEvent<HTMLElement>) => {
    if (onOpen) {
      onOpen();
    }
    setActionMenuAnchorEl(event.currentTarget);
  };

  const handleCloseActionMenu = () => {
    if (onClose) {
      onClose();
    }
    setActionMenuAnchorEl(null);
  };

  const onItemClick = (selectedItem: DropdownItem) => {
    handleCloseActionMenu();
    if (onOptionItemClick) {
      onOptionItemClick(selectedItem);
    }
  };

  return (
    <>
      <Box
        sx={[
          {
            display: 'inline',
          },
          { marginLeft: 1 },
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
      >
        <Tooltip title={strings.MORE_OPTIONS}>
          <Button
            id='more-options'
            icon='menuVertical'
            onClick={(event) => event && handleClickActionMenuButton(event)}
            priority={priority ?? 'secondary'}
            size={size || 'medium'}
            type={type}
          />
        </Tooltip>
      </Box>

      {actionMenuAnchorEl && (
        <Popover
          sections={[optionItems]}
          handleClick={onItemClick}
          itemRenderer={itemRenderer}
          anchorElement={actionMenuAnchorEl}
          setAnchorElement={setActionMenuAnchorEl}
          onClose={onClose}
          menuAlign={menuAlign}
        />
      )}
    </>
  );
}
