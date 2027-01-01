import React from 'react';
import { darkColors, lightColors, useTheme } from 'themes';
import { FormField } from 'components/form/FormField';
import { ColorPickerCarousel, IconPickerGrid } from 'components/IconPickerGrid';

interface GroupAppearanceFieldsProps {
  color: string;
  icon: string;
  onChangeColor: (color: string) => void;
  onChangeIcon: (icon: string) => void;
}

/**
 * Seções "Cor" e "Ícone" do grupo compartilhado.
 */
export function GroupAppearanceFields({
  color,
  icon,
  onChangeColor,
  onChangeIcon,
}: GroupAppearanceFieldsProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  return (
    <>
      <FormField label="Cor">
        <ColorPickerCarousel selectedColor={color} onSelectColor={onChangeColor} colors={colors} />
      </FormField>
      <FormField label="Ícone" className="mb-8">
        <IconPickerGrid
          selectedIcon={icon}
          onSelectIcon={onChangeIcon}
          selectedColor={color}
          colors={colors}
          containerPadding={72}
        />
      </FormField>
    </>
  );
}
