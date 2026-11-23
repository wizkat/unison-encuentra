import { Check, ChevronDown } from 'lucide-react-native'
import { useRef, useState } from 'react'
import {
  FlatList,
  Modal,
  Pressable,
  Text,
  View,
  useWindowDimensions,
  type View as RNView,
} from 'react-native'

interface Option {
  label: string
  value: string
}

interface SelectFieldProps {
  label: string
  value: string
  options: Option[]
  onChange: (value: string) => void
}

interface Anchor {
  x: number
  y: number
  width: number
}

export function SelectField({ label, value, options, onChange }: SelectFieldProps) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions()
  const [open, setOpen] = useState(false)
  const [anchor, setAnchor] = useState<Anchor | null>(null)
  const triggerRef = useRef<RNView>(null)
  const selected = options.find((o) => o.value === value)

  const handleOpen = () => {
    triggerRef.current?.measureInWindow((x, y, width, height) => {
      setAnchor({ x, y: y + height + 4, width })
      setOpen(true)
    })
  }

  return (
    <View className="w-full">
      {label ? (
        <Text className="mb-1.5 text-xs font-semibold text-admin-muted">{label}</Text>
      ) : null}

      <Pressable
        ref={triggerRef}
        onPress={handleOpen}
        className="flex-row items-center justify-between rounded-lg border border-admin-border bg-white px-3 py-2.5"
      >
        <Text className="text-sm text-admin-text">{selected?.label ?? 'Seleccionar'}</Text>
        <ChevronDown size={14} color="#7F8C8D" />
      </Pressable>

      <Modal
        visible={open && anchor !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable className="flex-1" onPress={() => setOpen(false)}>
          {anchor ? (
            <View
              style={{
                position: 'absolute',
                top: Math.min(anchor.y, Math.max(12, windowHeight - 292)),
                left: Math.max(12, Math.min(anchor.x, windowWidth - Math.min(windowWidth - 24, Math.max(anchor.width, 200)) - 12)),
                width: Math.min(windowWidth - 24, Math.max(anchor.width, 200)),
                maxHeight: Math.min(280, windowHeight - 32),
              }}
              className="overflow-hidden rounded-xl border border-admin-border bg-white shadow-md"
            >
              <FlatList
                data={options}
                keyExtractor={(item) => item.value}
                renderItem={({ item }) => {
                  const isSelected = item.value === value

                  return (
                    <Pressable
                      onPress={() => {
                        onChange(item.value)
                        setOpen(false)
                      }}
                      className={`flex-row items-center justify-between px-4 py-3 ${
                        isSelected ? 'bg-admin-primaryLight' : ''
                      }`}
                    >
                      <Text
                        className={`text-sm ${
                          isSelected ? 'font-semibold text-admin-primary' : 'text-admin-text'
                        }`}
                      >
                        {item.label}
                      </Text>

                      {isSelected ? <Check size={16} color="#003366" /> : null}
                    </Pressable>
                  )
                }}
              />
            </View>
          ) : null}
        </Pressable>
      </Modal>
    </View>
  )
}