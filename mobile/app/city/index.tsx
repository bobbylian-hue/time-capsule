import { Redirect, useLocalSearchParams } from "expo-router";
import CityScreen from "../../src/features/city/CityScreen";
import { CITY_LEVELS } from "../../src/services/cityLevels";

/** A friend's city (?friend=&name=). Your own is Today's Hunt on the home screen. */
export default function CityRoute() {
  const { friend } = useLocalSearchParams<{ friend?: string }>();
  return CITY_LEVELS && friend ? <CityScreen /> : <Redirect href="/" />;
}
