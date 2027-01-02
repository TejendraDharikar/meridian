import { Linking, StyleSheet, View } from "react-native";
import { appConfig } from "@/lib/config";
import { TextButton } from "./text-button";

const PRIVACY_URL = `${appConfig.webUrl}/privacy`;

/** Opens the website's privacy policy in the browser. Google Play asks for it inside the app. */
export function PrivacyLink() {
  return (
    <View style={styles.center}>
      <TextButton
        label="Privacy policy"
        role="link"
        onPress={() => void Linking.openURL(PRIVACY_URL)}
      />
    </View>
  );
}

const styles = StyleSheet.create({ center: { alignItems: "center" } });
