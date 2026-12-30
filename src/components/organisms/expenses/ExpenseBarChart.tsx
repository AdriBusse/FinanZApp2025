import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { BarChart } from 'react-native-gifted-charts';

export type ExpenseBarChartItem = {
  id?: string;
  label: string;
  tooltipTitle?: string;
  value: number;
  color?: string;
};

type Props = {
  items: ExpenseBarChartItem[];
  currency: string;
  formatAmount: (value: number) => string;
  barWidth?: number;
  spacing?: number;
  labelHeight?: number;
  labelsExtraHeight?: number;
  defaultBarColor?: string;
  fadeBackgroundColor?: string;
  idPrefix?: string;
};

const BAR_LABEL_FONT_SIZE = 11;
const BAR_LABEL_FADE_HEIGHT = 24;
const DEFAULT_CARD_BG = '#1e212b';

export function formatCompactYAxisLabel(raw: string, currency: string) {
  const num = Number(raw);
  if (!Number.isFinite(num)) return `${raw} ${currency}`;
  if (Math.abs(num) >= 1000) {
    const compact = Number((num / 1000).toFixed(1));
    return `${compact}k ${currency}`;
  }
  const formatted =
    Math.abs(num) < 10 && !Number.isInteger(num)
      ? Number(num.toFixed(1)).toString()
      : Math.round(num).toString();
  return `${formatted} ${currency}`;
}

function VerticalFadingBarLabel({
  text,
  width,
  height,
  fadeId,
  fadeBackgroundColor,
}: {
  text: string;
  width: number;
  height: number;
  fadeId: string;
  fadeBackgroundColor: string;
}) {
  const estimatedLength = text.length * (BAR_LABEL_FONT_SIZE * 0.6);
  const shouldFade = estimatedLength > height - 8;

  return (
    <View style={styles.barLabelWrap} pointerEvents="none">
      <Svg width={width} height={height}>
        {shouldFade && (
          <Defs>
            <LinearGradient id={fadeId} x1="0" y1="0" x2="0" y2="1">
              <Stop
                offset="0"
                stopColor={fadeBackgroundColor}
                stopOpacity="0"
              />
              <Stop
                offset="0.7"
                stopColor={fadeBackgroundColor}
                stopOpacity="0.85"
              />
              <Stop
                offset="1"
                stopColor={fadeBackgroundColor}
                stopOpacity="1"
              />
            </LinearGradient>
          </Defs>
        )}
        <SvgText
          testID="bar-label-text"
          x={0}
          y={0}
          transform={`translate(${width / 2}, 2) rotate(90)`}
          fill="#cbd5e1"
          fontSize={BAR_LABEL_FONT_SIZE}
          fontWeight="600"
          textAnchor="start"
          dy={4}
        >
          {text}
        </SvgText>
        {shouldFade && (
          <Rect
            testID="bar-label-fade"
            x={0}
            y={height - BAR_LABEL_FADE_HEIGHT}
            width={width}
            height={BAR_LABEL_FADE_HEIGHT}
            fill={`url(#${fadeId})`}
          />
        )}
      </Svg>
    </View>
  );
}

function createBarLabel(
  text: string,
  width: number,
  height: number,
  fadeId: string,
  fadeBackgroundColor: string,
) {
  return () => (
    <VerticalFadingBarLabel
      text={text}
      width={width}
      height={height}
      fadeId={fadeId}
      fadeBackgroundColor={fadeBackgroundColor}
    />
  );
}

export default function ExpenseBarChart({
  items,
  currency,
  formatAmount,
  barWidth = 18,
  spacing = 18,
  labelHeight = 76,
  labelsExtraHeight = 36,
  defaultBarColor = '#2e7d32',
  fadeBackgroundColor = DEFAULT_CARD_BG,
  idPrefix = 'bar',
}: Props) {
  const slotWidth = barWidth + spacing;

  const chartData = useMemo(
    () =>
      items.map((item, index) => ({
        label: item.label,
        name: item.tooltipTitle ?? item.label,
        dateKey: item.tooltipTitle,
        value: item.value,
        frontColor: item.color ?? defaultBarColor,
        labelComponent: createBarLabel(
          item.label,
          slotWidth,
          labelHeight,
          `${idPrefix}-fade-${index}`,
          fadeBackgroundColor,
        ),
      })),
    [
      items,
      defaultBarColor,
      slotWidth,
      labelHeight,
      idPrefix,
      fadeBackgroundColor,
    ],
  );

  const formatYLabel = (raw: string) => formatCompactYAxisLabel(raw, currency);

  return (
    <View style={styles.barChartWrap}>
      <BarChart
        data={chartData as any}
        barWidth={barWidth}
        spacing={spacing}
        initialSpacing={14}
        noOfSections={4}
        frontColor={defaultBarColor}
        xAxisThickness={1}
        yAxisThickness={1}
        xAxisColor={'#334155'}
        yAxisColor={'#334155'}
        rulesColor={'#334155'}
        rulesType="dashed"
        yAxisLabelWidth={50}
        yAxisTextStyle={styles.yAxisText}
        formatYLabel={formatYLabel}
        xAxisLabelsHeight={labelHeight}
        labelsDistanceFromXaxis={labelHeight - 18}
        labelsExtraHeight={labelsExtraHeight}
        renderTooltip={(item: any, index: number) => {
          const len = chartData.length;
          const shiftStyle =
            index >= len - 1
              ? styles.tooltipShiftLeft
              : index <= 0
              ? styles.tooltipShiftRight
              : null;
          return (
            <View style={[styles.tooltip, shiftStyle]}>
              <Text style={styles.tooltipText}>
                {item?.dateKey ?? item?.name ?? item?.label ?? ''}
              </Text>
              <Text style={styles.tooltipValue}>
                {formatAmount(Number(item?.value ?? 0))}
              </Text>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  barChartWrap: {
    paddingVertical: 8,
    overflow: 'visible',
  },
  yAxisText: {
    color: '#94a3b8',
    fontSize: 10,
  },
  barLabelWrap: {
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  tooltip: {
    backgroundColor: '#111827',
    borderColor: '#374151',
    borderWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  tooltipShiftLeft: {
    marginLeft: -30,
  },
  tooltipShiftRight: {
    marginLeft: 30,
  },
  tooltipText: {
    color: '#94a3b8',
    fontSize: 10,
  },
  tooltipValue: {
    color: '#e5e7eb',
    fontWeight: '700',
    fontSize: 12,
    marginTop: 2,
  },
});
