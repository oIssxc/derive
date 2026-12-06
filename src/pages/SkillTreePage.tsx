import { memo, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Background, Controls, Handle, MiniMap, Position, ReactFlow, type Edge, type Node, type NodeProps } from '@xyflow/react';
import dagre from '@dagrejs/dagre';
import type { Catalog } from '@/content/catalog';
import type { TopicStatusInfo } from '@/engine/states';
import { TOPIC_STATE_LABELS, type TopicState } from '@/engine/types';
import { useProgress } from '@/storage/progress-context';
import { STATE_COLOR } from '@/components/topic/state-style';
import { Segmented } from '@/widgets/WidgetFrame';

interface TopicNodeData extends Record<string, unknown> {
  title: string;
  courseShort: string;
  color: string;
  state: TopicState;
  ghost: boolean;
  plannedCourse?: boolean;
  description?: string;
}

const W = 190;
const H = 54;

const TopicNode = memo(function TopicNode({ data }: NodeProps<Node<TopicNodeData>>) {
  const s = data.state;
  const filled = s === 'mastered' || s === 'review-due';
  const dim = data.ghost || s === 'planned' || data.plannedCourse;
  return (
    <div
      className={`rounded-xl border px-3 py-1.5 text-left transition-transform hover:scale-[1.04] ${s === 'review-due' ? 'pulse-due' : ''}`}
      style={{
        width: W,
        height: H,
        opacity: dim ? 0.42 : 1,
        borderStyle: s === 'planned' || data.plannedCourse ? 'dashed' : 'solid',
        borderColor: s === 'locked' ? '#3a3a3a' : data.color,
        background: filled ? `color-mix(in oklab, ${data.color} 28%, #141414)` : s === 'in-progress' ? `color-mix(in oklab, ${data.color} 12%, #141414)` : '#141414',
        boxShadow: filled ? `0 0 16px -4px ${data.color}` : undefined,
      }}
      title={`${data.title}: ${TOPIC_STATE_LABELS[s]}`}
    >
      <Handle type="target" position={Position.Left} style={{ opacity: 0 }} />
      <div className="flex items-center gap-1.5">
        <span className="size-2 shrink-0 rounded-full" style={{ background: STATE_COLOR[s] }} />
        <span className="font-mono text-[9px] uppercase tracking-wider" style={{ color: data.color }}>
          {data.courseShort}
        </span>
      </div>
      <p className="line-clamp-2 text-[11px] leading-tight text-ink">{data.title}</p>
      <Handle type="source" position={Position.Right} style={{ opacity: 0 }} />
    </div>
  );
});

const nodeTypes = { topic: TopicNode };

function buildLayout(catalog: Catalog, states: Map<string, TopicStatusInfo>, courseFilter: string) {
  const inCourse = (id: string) => courseFilter === 'all' || catalog.topicsById.get(id)?.courseId === courseFilter;
  const ids = new Set(catalog.topics.filter((t) => inCourse(t.id)).map((t) => t.id));
  const ghosts = new Set<string>();
  if (courseFilter !== 'all') {
    for (const id of ids) for (const p of catalog.graph.prereqs.get(id) ?? []) if (!ids.has(p)) ghosts.add(p);
  }
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: 'LR', nodesep: 12, ranksep: 70, marginx: 20, marginy: 20 });
  g.setDefaultEdgeLabel(() => ({}));
  for (const id of [...ids, ...ghosts]) g.setNode(id, { width: W, height: H });
  const edges: Edge[] = [];
  for (const id of ids) {
    for (const p of catalog.graph.prereqs.get(id) ?? []) {
      if (!ids.has(p) && !ghosts.has(p)) continue;
      g.setEdge(p, id);
      const cross = catalog.topicsById.get(p)?.courseId !== catalog.topicsById.get(id)?.courseId;
      const st = states.get(p)?.state;
      edges.push({
        id: `${p}->${id}`,
        source: p,
        target: id,
        style: { stroke: st === 'mastered' || st === 'review-due' ? '#2f6f60' : cross ? '#5a4a6a' : '#333', strokeWidth: 1.2, strokeDasharray: cross ? '4 3' : undefined },
      });
    }
  }
  dagre.layout(g);
  const nodes: Node<TopicNodeData>[] = [];
  let maxY = 0;
  for (const id of [...ids, ...ghosts]) {
    const t = catalog.topicsById.get(id)!;
    const c = catalog.coursesById.get(t.courseId)!;
    const pos = g.node(id);
    maxY = Math.max(maxY, pos.y);
    nodes.push({
      id,
      type: 'topic',
      position: { x: pos.x - W / 2, y: pos.y - H / 2 },
      data: { title: t.title, courseShort: c.shortTitle, color: c.color, state: states.get(id)?.state ?? 'planned', ghost: ghosts.has(id) },
    });
  }
  // Planned course stubs: greyed-out nodes below the graph.
  if (courseFilter === 'all') {
    catalog.courses
      .filter((c) => c.status === 'planned')
      .forEach((c, i) => {
        nodes.push({
          id: `course:${c.id}`,
          type: 'topic',
          position: { x: 20 + i * (W + 24), y: maxY + 140 },
          data: { title: `${c.title} (planned course)`, courseShort: c.shortTitle, color: c.color, state: 'planned', ghost: false, plannedCourse: true },
        });
      });
  }
  return { nodes, edges };
}

export default function SkillTreePage() {
  const { catalog, states } = useProgress();
  const navigate = useNavigate();
  const [course, setCourse] = useState<string>('calc2');
  const { nodes, edges } = useMemo(() => buildLayout(catalog, states, course), [catalog, states, course]);

  return (
    <div className="space-y-4">
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Skill tree</h1>
        <p className="text-sm text-muted">The prerequisite graph behind every course. Arrows point from a prerequisite to what it unlocks; dashed arrows cross courses. Scroll to zoom, drag to pan, click a topic to open it.</p>
      </header>
      <Segmented
        label="Show"
        value={course}
        onChange={setCourse}
        options={[{ value: 'all', label: 'Everything' }, ...catalog.courses.filter((c) => c.status === 'active').map((c) => ({ value: c.id, label: c.title }))]}
      />
      <div className="flex flex-wrap gap-3 text-xs text-muted">
        {(Object.keys(STATE_COLOR) as TopicState[]).map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ background: STATE_COLOR[s] }} /> {TOPIC_STATE_LABELS[s]}
          </span>
        ))}
      </div>
      <div className="h-[72vh] overflow-hidden rounded-2xl border border-line bg-panel" data-testid="skill-tree">
        <ReactFlow
          key={course}
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.08 }}
          minZoom={0.08}
          maxZoom={2}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          onlyRenderVisibleElements
          proOptions={{ hideAttribution: true }}
          onNodeClick={(_, n) => {
            if (n.id.startsWith('course:')) navigate(`/course/${n.id.slice(7)}`);
            else navigate(`/topic/${n.id}`);
          }}
        >
          <Background gap={28} color="#1f1f1f" />
          <Controls showInteractive={false} />
          <MiniMap pannable zoomable nodeColor={(n) => STATE_COLOR[(n.data as TopicNodeData).state]} maskColor="rgba(0,0,0,0.6)" />
        </ReactFlow>
      </div>
    </div>
  );
}
