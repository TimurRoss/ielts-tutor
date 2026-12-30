import { Fragment, useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Action, colors } from './ui';

type InlineProps = { text: string };

function InlineText({ text }: InlineProps) {
  const parts = text.split(/(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*]+\*|_[^_]+_)/g);
  return <>{parts.map((part, index) => {
    if (part.startsWith('**') || part.startsWith('__')) {
      return <Text key={index} style={local.bold}>{part.slice(2, -2)}</Text>;
    }
    if (part.startsWith('`')) return <Text key={index} style={local.code}>{part.slice(1, -1)}</Text>;
    if ((part.startsWith('*') && part.endsWith('*')) || (part.startsWith('_') && part.endsWith('_'))) {
      return <Text key={index} style={local.italic}>{part.slice(1, -1)}</Text>;
    }
    return <Fragment key={index}>{part}</Fragment>;
  })}</>;
}

function tableCells(line: string) {
  return line.trim().slice(1, -1).split('|').map(cell => cell.trim());
}

function LessonFigure({ source, caption }: { source: ImageSourcePropType; caption: string }) {
  const [expanded, setExpanded] = useState(false);
  const dimensions = Image.resolveAssetSource(source);
  const aspectRatio = dimensions?.width && dimensions.height ? dimensions.width / dimensions.height : 1;
  return <View style={local.figure}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Expand image${caption ? `: ${caption}` : ''}`}
      onPress={() => setExpanded(true)} style={local.expand}>
      <Text style={local.expandIcon}>⤢</Text>
    </Pressable>
    <View style={[local.imageBox, { aspectRatio }]}>
      <Image source={source} resizeMode="contain" accessibilityLabel={caption} style={local.image} />
    </View>
    {!!caption && <Text style={local.caption}>{caption}</Text>}
    <Modal visible={expanded} presentationStyle="fullScreen" animationType="fade" onRequestClose={() => setExpanded(false)}>
      <SafeAreaView style={local.fullScreen}>
        <Action label="Close image" secondary onPress={() => setExpanded(false)} />
        <Image source={source} resizeMode="contain" accessibilityLabel={caption} style={local.fullImage} />
        {!!caption && <Text style={local.caption}>{caption}</Text>}
      </SafeAreaView>
    </Modal>
  </View>;
}

export function GrammarLessonView({ markdown, images }: {
  markdown: string;
  images: Record<string, ImageSourcePropType>;
}) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let paragraph: string[] = [];
  let code: string[] | null = null;

  function flushParagraph() {
    if (!paragraph.length) return;
    blocks.push(<Text key={`paragraph-${blocks.length}`} style={local.paragraph}><InlineText text={paragraph.join(' ')} /></Text>);
    paragraph = [];
  }

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      flushParagraph();
      if (code) {
        blocks.push(<Text key={`code-${blocks.length}`} style={local.codeBlock}>{code.join('\n')}</Text>);
        code = null;
      } else {
        code = [];
      }
      continue;
    }
    if (code) {
      code.push(line);
      continue;
    }
    if (!trimmed) {
      flushParagraph();
      continue;
    }
    const separator = lines[index + 1]?.trim();
    if (trimmed.startsWith('|') && trimmed.endsWith('|') && separator?.startsWith('|') && separator.endsWith('|')) {
      const headings = tableCells(trimmed);
      const markers = tableCells(separator);
      if (markers.length === headings.length && markers.every(cell => /^:?-{3,}:?$/.test(cell))) {
        flushParagraph();
        const rows = [headings];
        index += 1;
        while (index + 1 < lines.length) {
          const next = lines[index + 1].trim();
          if (!next.startsWith('|') || !next.endsWith('|')) break;
          const cells = tableCells(next);
          if (cells.length !== headings.length) break;
          rows.push(cells);
          index += 1;
        }
        blocks.push(<View key={`table-${blocks.length}`} style={local.table}>
          {rows.map((row, rowIndex) => <View key={rowIndex} style={[local.tableRow, rowIndex === 0 && local.tableHeader]}>
            {row.map((cell, cellIndex) => <Text key={cellIndex} style={[local.tableCell, rowIndex === 0 && local.bold]}>
              <InlineText text={cell} />
            </Text>)}
          </View>)}
        </View>);
        continue;
      }
    }
    const example = trimmed.match(/^>\s+\*\*(Example(?: \d+)?):\*\*\s+(.+)$/i);
    if (example) {
      flushParagraph();
      blocks.push(<View key={`example-${blocks.length}`} style={local.example}>
        <Text style={local.exampleLabel}>{example[1]}</Text>
        <Text style={local.paragraph}><InlineText text={example[2]} /></Text>
      </View>);
      continue;
    }
    const image = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    const heading = trimmed.match(/^(#{1,6})\s+(.+)$/);
    const list = trimmed.match(/^([-*+]|\d+\.)\s+(.+)$/);
    if (image) {
      flushParagraph();
      const source = images[image[2]];
      blocks.push(source ? <LessonFigure key={`image-${blocks.length}`} source={source} caption={image[1]} /> : <Text key={`image-${blocks.length}`} style={local.caption}>{image[1]}</Text>);
    } else if (heading) {
      flushParagraph();
      blocks.push(<Text key={`heading-${blocks.length}`} accessibilityRole="header"
        style={heading[1].length <= 2 ? local.heading : local.subheading}><InlineText text={heading[2]} /></Text>);
    } else if (list) {
      flushParagraph();
      blocks.push(<View key={`list-${blocks.length}`} style={local.listItem}>
        <Text style={local.paragraph}>{/^\d/.test(list[1]) ? list[1] : '•'}</Text>
        <Text style={[local.paragraph, local.listText]}><InlineText text={list[2]} /></Text>
      </View>);
    } else {
      paragraph.push(trimmed);
    }
  }
  flushParagraph();
  if (code) blocks.push(<Text key="unfinished-code" style={local.codeBlock}>{code.join('\n')}</Text>);
  return <View style={local.content}>{blocks}</View>;
}

const local = StyleSheet.create({
  content: { gap: 12 },
  heading: { color: colors.text, fontFamily: 'Inter', fontSize: 23, lineHeight: 29, fontWeight: '700', marginTop: 8 },
  subheading: { color: colors.text, fontFamily: 'Inter', fontSize: 19, lineHeight: 25, fontWeight: '700', marginTop: 6 },
  paragraph: { color: colors.text, fontFamily: 'Inter', fontSize: 16, lineHeight: 25, fontWeight: '400' },
  bold: { fontWeight: '700' },
  italic: { fontStyle: 'italic' },
  code: { fontFamily: 'monospace', backgroundColor: colors.blueLight, color: colors.blueText },
  codeBlock: { fontFamily: 'monospace', color: colors.text, backgroundColor: colors.blueLight, padding: 12, borderRadius: 10, lineHeight: 22 },
  listItem: { flexDirection: 'row', gap: 10, paddingLeft: 4 },
  listText: { flex: 1 },
  figure: { backgroundColor: colors.background, borderRadius: 12, padding: 10, gap: 6 },
  imageBox: { width: '100%', maxWidth: 480, alignSelf: 'center', overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  expand: { alignSelf: 'flex-end', width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, justifyContent: 'center', alignItems: 'center' },
  expandIcon: { color: colors.blueText, fontSize: 24, lineHeight: 28 },
  fullScreen: { flex: 1, backgroundColor: colors.surface, paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  fullImage: { flex: 1, width: '100%' },
  example: { backgroundColor: '#FFF1E3', borderLeftColor: '#C45A12', borderLeftWidth: 3, borderRadius: 8, padding: 12, gap: 4 },
  exampleLabel: { fontFamily: 'Inter', color: '#8A3B0E', fontSize: 12, fontWeight: '700' },
  table: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, overflow: 'hidden' },
  tableRow: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  tableHeader: { backgroundColor: colors.blueLight },
  tableCell: { flex: 1, fontFamily: 'Inter', color: colors.text, fontSize: 13, lineHeight: 19, paddingHorizontal: 5, paddingVertical: 8 },
  caption: { color: colors.muted, fontSize: 13, lineHeight: 18, textAlign: 'center' },
});
