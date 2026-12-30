import React, { useMemo, useState } from 'react';
import {
  Dimensions,
  LayoutChangeEvent,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, {
  Circle,
  G,
  Path,
  Polyline,
  Rect,
  Text as SvgText,
} from 'react-native-svg';

export type ExpensePieSlice = {
  id: string;
  name: string;
  value: number;
  color: string;
};

type Props = {
  slices: ExpensePieSlice[];
  total: number;
  selectedIndex: number | null;
  onSelectSlice: (index: number | null) => void;
  formatAmount: (value: number) => string;
};

type ComputedSlice = {
  index: number;
  slice: ExpensePieSlice;
  startAngle: number;
  endAngle: number;
  midAngle: number;
  isRight: boolean;
  labelY: number;
};

const MIN_LABEL_GAP = 32;
const EDGE_PADDING = 4;
const VERTICAL_PADDING = 24;
const POP_OUT_DISTANCE = 6;
const CARD_BG = '#1e212b';

function polarToCartesian(cx: number, cy: number, r: number, angleRad: number) {
  return {
    x: cx + Math.cos(angleRad) * r,
    y: cy + Math.sin(angleRad) * r,
  };
}

function createDonutArcPath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number,
) {
  const outerStart = polarToCartesian(cx, cy, outerR, startAngle);
  const outerEnd = polarToCartesian(cx, cy, outerR, endAngle);
  const innerEnd = polarToCartesian(cx, cy, innerR, endAngle);
  const innerStart = polarToCartesian(cx, cy, innerR, startAngle);
  const largeArcFlag = endAngle - startAngle > Math.PI ? 1 : 0;

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArcFlag} 1 ${outerEnd.x.toFixed(
      2,
    )} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArcFlag} 0 ${innerStart.x.toFixed(
      2,
    )} ${innerStart.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function truncateLabel(text: string, maxChars: number) {
  if (text.length <= maxChars) return text;
  if (maxChars <= 1) return text.slice(0, 1);
  return `${text.slice(0, maxChars - 1).trimEnd()}…`;
}

function relaxSideLabels(items: ComputedSlice[], centerY: number) {
  if (items.length <= 1) return;
  items.sort((a, b) => a.labelY - b.labelY);

  // Push overlapping labels downward
  for (let i = 1; i < items.length; i++) {
    const minAllowed = items[i - 1].labelY + MIN_LABEL_GAP;
    if (items[i].labelY < minAllowed) {
      items[i].labelY = minAllowed;
    }
  }

  // Re-center the side stack vertically around the chart center when shifted
  const topY = items[0].labelY;
  const bottomY = items[items.length - 1].labelY;
  const stackCenter = (topY + bottomY) / 2;
  const maxDrift = MIN_LABEL_GAP * 0.75;
  const drift = stackCenter - centerY;
  if (Math.abs(drift) > maxDrift) {
    const shift = drift - Math.sign(drift) * maxDrift;
    for (const item of items) {
      item.labelY -= shift;
    }
  }
}

export default function ExpenseCategoryPieChart({
  slices,
  total,
  selectedIndex,
  onSelectSlice,
  formatAmount,
}: Props) {
  const defaultWidth = Math.max(
    260,
    Math.min(Dimensions.get('window').width - 56, 400),
  );
  const [chartWidth, setChartWidth] = useState(defaultWidth);

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = Math.floor(event.nativeEvent.layout.width);
    if (nextWidth > 0 && Math.abs(nextWidth - chartWidth) > 2) {
      setChartWidth(nextWidth);
    }
  };

  const activeIndex =
    selectedIndex != null && selectedIndex >= 0 && selectedIndex < slices.length
      ? selectedIndex
      : null;

  const layout = useMemo(() => {
    const sum = slices.reduce((acc, s) => acc + s.value, 0);
    const outerR = Math.round(Math.min(58, Math.max(44, chartWidth * 0.17)));
    const innerR = Math.round(outerR * 0.58);
    const elbowR = outerR + 12;
    const cx = chartWidth / 2;
    const baseCy = outerR + 46;

    let currentAngle = -Math.PI / 2;
    const computed: ComputedSlice[] = slices.map((slice, index) => {
      const fraction = sum > 0 ? slice.value / sum : 1 / slices.length;
      const sweep = fraction * Math.PI * 2;
      const startAngle = currentAngle;
      const endAngle = currentAngle + sweep;
      const midAngle = startAngle + sweep / 2;
      currentAngle = endAngle;

      const isRight = slices.length === 1 ? true : Math.cos(midAngle) >= 0;
      const naturalY = baseCy + Math.sin(midAngle) * (outerR + 16);

      return {
        index,
        slice,
        startAngle,
        endAngle,
        midAngle,
        isRight,
        labelY: naturalY,
      };
    });

    const rightItems = computed.filter(c => c.isRight);
    const leftItems = computed.filter(c => !c.isRight);
    relaxSideLabels(rightItems, baseCy);
    relaxSideLabels(leftItems, baseCy);

    const allYs = computed.map(c => c.labelY);
    const minY = Math.min(baseCy - outerR - POP_OUT_DISTANCE, ...allYs);
    const maxY = Math.max(baseCy + outerR + POP_OUT_DISTANCE, ...allYs);

    const shiftY = VERTICAL_PADDING - minY;
    const cy = baseCy + shiftY;
    const height = Math.max(
      (outerR + POP_OUT_DISTANCE + 24) * 2,
      Math.ceil(maxY - minY + VERTICAL_PADDING * 2),
    );

    const labelColumnWidth = Math.max(56, cx - outerR - 14 - EDGE_PADDING);
    const maxChars = Math.max(7, Math.floor(labelColumnWidth / 6.6));

    const items = computed.map(item => {
      const labelY = item.labelY + shiftY;
      const dy = Math.abs(labelY - cy);
      const donutHalfWidth =
        dy < outerR + 6
          ? Math.sqrt(Math.max(0, (outerR + 6) * (outerR + 6) - dy * dy))
          : 0;
      const rawElbowX = cx + Math.cos(item.midAngle) * elbowR;
      const elbowX = item.isRight
        ? Math.min(
            chartWidth - EDGE_PADDING - 44,
            Math.max(rawElbowX, cx + donutHalfWidth + 10),
          )
        : Math.max(
            EDGE_PADDING + 44,
            Math.min(rawElbowX, cx - donutHalfWidth - 10),
          );
      const lineEndX = item.isRight ? chartWidth - EDGE_PADDING : EDGE_PADDING;

      return {
        ...item,
        labelY,
        elbowX,
        lineEndX,
      };
    });

    return {
      cx,
      cy,
      outerR,
      innerR,
      height,
      maxChars,
      items,
    };
  }, [slices, chartWidth]);

  const handleToggle = (index: number) => {
    onSelectSlice(activeIndex === index ? null : index);
  };

  const activeSlice = activeIndex != null ? slices[activeIndex] : null;
  const { cx, cy, outerR, innerR, height, maxChars, items } = layout;
  const hasSelection = activeIndex != null;

  return (
    <View style={styles.wrapper} onLayout={handleLayout}>
      <Svg width={chartWidth} height={height}>
        {/* Donut slices */}
        <G>
          {items.map(item => {
            const isSelected = activeIndex === item.index;
            const opacity = hasSelection ? (isSelected ? 1 : 0.3) : 1;
            const offset =
              isSelected && slices.length > 1 ? POP_OUT_DISTANCE : 0;
            const sliceCx = cx + Math.cos(item.midAngle) * offset;
            const sliceCy = cy + Math.sin(item.midAngle) * offset;
            const strokeColor = isSelected ? '#f8fafc' : CARD_BG;
            const strokeWidth = isSelected ? 2 : 2;

            if (slices.length === 1) {
              const midR = (outerR + innerR) / 2;
              return (
                <G
                  key={`slice-${item.slice.id}-${item.index}`}
                  opacity={opacity}
                >
                  <Circle
                    testID={`pie-slice-${item.index}`}
                    cx={sliceCx}
                    cy={sliceCy}
                    r={midR}
                    fill="none"
                    stroke={item.slice.color}
                    strokeWidth={outerR - innerR}
                    onPress={() => handleToggle(item.index)}
                  />
                  {isSelected && (
                    <Circle
                      cx={sliceCx}
                      cy={sliceCy}
                      r={outerR + 1}
                      fill="none"
                      stroke="#f8fafc"
                      strokeWidth={2}
                    />
                  )}
                </G>
              );
            }

            const pathD = createDonutArcPath(
              sliceCx,
              sliceCy,
              innerR,
              isSelected ? outerR + 2 : outerR,
              item.startAngle,
              item.endAngle,
            );

            return (
              <Path
                key={`slice-${item.slice.id}-${item.index}`}
                testID={`pie-slice-${item.index}`}
                d={pathD}
                fill={item.slice.color}
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                opacity={opacity}
                onPress={() => handleToggle(item.index)}
              />
            );
          })}
        </G>

        {/* Leader lines and callout labels */}
        <G>
          {items.map(item => {
            const isSelected = activeIndex === item.index;
            const lineOpacity = hasSelection ? (isSelected ? 1 : 0.22) : 0.85;
            const textOpacity = hasSelection ? (isSelected ? 1 : 0.3) : 1;
            const anchorR =
              outerR +
              (isSelected ? (slices.length > 1 ? POP_OUT_DISTANCE : 0) + 2 : 0);
            const startPoint = polarToCartesian(cx, cy, anchorR, item.midAngle);
            const points = `${startPoint.x.toFixed(1)},${startPoint.y.toFixed(
              1,
            )} ${item.elbowX.toFixed(1)},${item.labelY.toFixed(
              1,
            )} ${item.lineEndX.toFixed(1)},${item.labelY.toFixed(1)}`;
            const textAnchor = item.isRight ? 'end' : 'start';
            const textX = item.lineEndX;
            const hitX = item.isRight
              ? Math.min(item.elbowX, item.lineEndX - 60)
              : EDGE_PADDING;
            const hitWidth = Math.max(
              60,
              Math.abs(item.lineEndX - item.elbowX) + 8,
            );

            return (
              <G key={`callout-${item.slice.id}-${item.index}`}>
                <Circle
                  cx={startPoint.x}
                  cy={startPoint.y}
                  r={isSelected ? 3.5 : 2.5}
                  fill={item.slice.color}
                  opacity={lineOpacity}
                />
                <Polyline
                  testID={`pie-line-${item.index}`}
                  points={points}
                  fill="none"
                  stroke={item.slice.color}
                  strokeWidth={isSelected ? 2.2 : 1.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={lineOpacity}
                />
                <SvgText
                  testID={`pie-label-name-${item.index}`}
                  x={textX}
                  y={item.labelY - 5}
                  fill={isSelected ? '#ffffff' : '#cbd5e1'}
                  fontSize={isSelected ? 12 : 11}
                  fontWeight={isSelected ? '700' : '600'}
                  textAnchor={textAnchor}
                  opacity={textOpacity}
                >
                  {truncateLabel(item.slice.name, maxChars)}
                </SvgText>
                <SvgText
                  testID={`pie-label-amount-${item.index}`}
                  x={textX}
                  y={item.labelY + 13}
                  fill={isSelected ? item.slice.color : '#94a3b8'}
                  fontSize={isSelected ? 12 : 11}
                  fontWeight={isSelected ? '700' : '500'}
                  textAnchor={textAnchor}
                  opacity={textOpacity}
                >
                  {formatAmount(item.slice.value)}
                </SvgText>
                <Rect
                  testID={`pie-callout-hit-${item.index}`}
                  x={hitX}
                  y={item.labelY - 17}
                  width={hitWidth}
                  height={34}
                  fill="transparent"
                  onPress={() => handleToggle(item.index)}
                />
              </G>
            );
          })}
        </G>
      </Svg>

      {/* Center total / active slice label */}
      <View
        style={[
          styles.centerOverlay,
          {
            left: cx - innerR + 4,
            top: cy - innerR + 4,
            width: (innerR - 4) * 2,
            height: (innerR - 4) * 2,
          },
        ]}
        pointerEvents="box-none"
      >
        <TouchableOpacity
          testID="pie-center-label"
          activeOpacity={0.8}
          disabled={!activeSlice}
          onPress={() => onSelectSlice(null)}
          style={styles.centerButton}
        >
          <Text
            style={[
              styles.centerTitle,
              activeSlice && { color: activeSlice.color },
            ]}
            numberOfLines={2}
          >
            {activeSlice ? activeSlice.name : 'Total'}
          </Text>
          <Text
            style={styles.centerAmount}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatAmount(activeSlice ? activeSlice.value : total)}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerButton: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  centerTitle: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  centerAmount: {
    color: '#f8fafc',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
    textAlign: 'center',
  },
});
