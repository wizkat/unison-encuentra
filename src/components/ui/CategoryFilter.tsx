import type { Category } from '@/domain'
import { Sparkles } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { Pressable, ScrollView, Text } from 'react-native'

interface CategoryFilterProps {
  categories: Category[]
  selectedId: string | null
  onSelect: (id: string | null) => void
}

export function CategoryFilter({ categories, selectedId, onSelect }: CategoryFilterProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}
    >
      <Chip
        label="Todos"
        active={selectedId === null}
        onPress={() => onSelect(null)}
        leading={<Sparkles size={14} color={selectedId === null ? '#ffffff' : '#0B63C5'} />}
      />
      {categories.map((cat) => (
        <Chip
          key={cat.id}
          label={cat.name}
          icon={cat.icon}
          active={selectedId === cat.id}
          onPress={() => onSelect(cat.id)}
        />
      ))}
    </ScrollView>
  )
}

function Chip({
  label,
  icon,
  leading,
  active,
  onPress,
}: {
  label: string
  icon?: string
  leading?: ReactNode
  active: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      onPress={onPress}
      className={`flex-row items-center gap-1.5 rounded-full border px-4 py-2 ${
        active ? 'border-unison-600 bg-unison-600' : 'border-neutral-200 bg-white'
      }`}
    >
      {leading ?? (icon ? <Text className="text-sm">{icon}</Text> : null)}
      <Text className={`text-sm font-medium ${active ? 'text-white' : 'text-neutral-700'}`}>
        {label}
      </Text>
    </Pressable>
  )
}