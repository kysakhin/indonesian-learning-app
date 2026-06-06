import { View, Text, TouchableOpacity } from 'react-native';
import type { AppAccessResult } from '@repo/shared';
import { accessDeniedMessage } from '@/lib/appAccess';
import { LogOutIcon } from 'lucide-react-native';

type Props = {
  result: AppAccessResult | null;
  onSignOut: () => void;
};

export function AccessBlockedView({ result, onSignOut }: Props) {
  const message = result
    ? accessDeniedMessage(result)
    // 'Checking access failed. Try again or contact your instructor.'
    : 'Toegangscontrole mislukt. Probeer het opnieuw of neem contact op met je docent.';

  return (
    <View className="flex-1 justify-center bg-bg px-6">
      {/* No app access */}
      <Text className="text-center text-xl font-semibold text-gray-900">Geen toegang tot app</Text>
      <Text className="mt-4 text-center text-base leading-6 text-gray-600">{message}</Text>
      <TouchableOpacity
        className="mt-8 self-center rounded-xl bg-teal-600 px-8 py-3 active:opacity-90 flex-row items-center justify-center gap-2"
        onPress={onSignOut}
      >
        {/* Sign out */}
        <LogOutIcon size={20} color="white" />
        <Text className="text-center text-base font-semibold text-white">Uitloggen</Text>
      </TouchableOpacity>
    </View>
  );
}
