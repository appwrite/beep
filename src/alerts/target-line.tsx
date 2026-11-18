import { type StyleProp, StyleSheet, Text, type TextStyle, View } from 'react-native';

/**
 * One line of text around a probe's target, where only the target gives way when it's too long, from its middle, so
 * the host and the path's end stay readable and the parts beside it (project, interval) are never cut.
 */
export function TargetLine({
  before,
  target,
  after,
  style,
}: {
  before?: string;
  target: string;
  after?: string;
  style: StyleProp<TextStyle>;
}) {
  return (
    <View style={styles.line}>
      {!!before && <Text style={style}>{before} · </Text>}
      <Text style={[style, styles.target]} numberOfLines={1} ellipsizeMode="middle">
        {target}
      </Text>
      {!!after && <Text style={style}> · {after}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
  },
  target: {
    flexShrink: 1,
  },
});
