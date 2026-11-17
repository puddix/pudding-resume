import React,{ createContext,useContext,useMemo } from 'react';

interface PhotoInteractionValue {
  enabled: boolean;
  selected: boolean;
  select: () => void;
  deselect: () => void;
}

const PhotoInteractionContext = createContext<PhotoInteractionValue>({
  enabled: false,
  selected: false,
  select: () => undefined,
  deselect: () => undefined,
});

export function PhotoInteractionProvider({
  enabled,
  selected,
  onSelect,
  onDeselect,
  children,
}: {
  enabled: boolean;
  selected: boolean;
  onSelect: () => void;
  onDeselect: () => void;
  children: React.ReactNode;
}) {
  const value = useMemo(() => ({
    enabled,
    selected,
    select: onSelect,
    deselect: onDeselect,
  }), [enabled, onDeselect, onSelect, selected]);

  return (
    <PhotoInteractionContext.Provider value={value}>
      {children}
    </PhotoInteractionContext.Provider>
  );
}

export function usePhotoInteraction() {
  return useContext(PhotoInteractionContext);
}
