import React, { useEffect, useState } from "react";
import { Image, Platform, View } from "react-native";

export default function AuthenticatedImage({ uri, token, style, accessibilityLabel, resizeMode = "cover" }) {
  const [webUri, setWebUri] = useState(null);

  useEffect(() => {
    if (Platform.OS !== "web" || !uri || !token) {
      setWebUri(null);
      return undefined;
    }

    let objectUrl;
    const controller = new AbortController();
    fetch(uri, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    }).then((response) => {
      if (!response.ok) throw new Error(`Image request failed (${response.status}).`);
      return response.blob();
    }).then((blob) => {
      objectUrl = URL.createObjectURL(blob);
      setWebUri(objectUrl);
    }).catch((error) => {
      if (error.name !== "AbortError") {
        console.error("Could not load the authenticated image:", error.message);
      }
    });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [token, uri]);

  if (!uri || (Platform.OS === "web" && !webUri)) {
    return <View style={style} accessibilityLabel={accessibilityLabel} />;
  }

  const source = Platform.OS === "web"
    ? { uri: webUri }
    : { uri, headers: token ? { Authorization: `Bearer ${token}` } : undefined };
  return <Image source={source} style={style} resizeMode={resizeMode} accessibilityLabel={accessibilityLabel} />;
}
