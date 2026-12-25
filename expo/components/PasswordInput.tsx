import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Input } from "@/components/ui/Input";

interface PasswordInputProps {
  value: string;
  onChangeText: (value: string) => void;
  /** A password being chosen, so the phone offers to save it rather than fill in an old one. */
  isNew?: boolean;
  onSubmitEditing?: () => void;
}

/** A password field whose text can be shown, so a mistyped password is caught before it locks someone out. */
export function PasswordInput({ value, onChangeText, isNew = false, onSubmitEditing }: PasswordInputProps) {
  const [shown, setShown] = useState(false);
  return (
    <View>
      <Input
        placeholder="Password"
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={!shown}
        autoCapitalize="none"
        autoCorrect={false}
        textContentType={isNew ? "newPassword" : "password"}
        autoComplete={isNew ? "new-password" : "current-password"}
        accessibilityLabel="Password"
        onSubmitEditing={onSubmitEditing}
        className="pr-[76px]"
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={shown ? "Hide password" : "Show password"}
        onPress={() => setShown(!shown)}
        className="absolute bottom-0 right-0 top-0 min-h-[44px] min-w-[64px] items-center justify-center px-3 active:opacity-60"
      >
        <Text className="text-[15px] font-semibold text-primary">{shown ? "Hide" : "Show"}</Text>
      </Pressable>
    </View>
  );
}
