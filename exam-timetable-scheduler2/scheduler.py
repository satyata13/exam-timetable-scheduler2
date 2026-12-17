"""Exam scheduling with Graph Coloring and a Greedy strategy.

Vertex : a subject
Edge   : two subjects that share at least one student
Color  : an exam time slot
"""

from itertools import combinations


def build_conflict_graph(subjects):
    
    graph = {subject: [] for subject in subjects}
    for first, second in combinations(subjects, 2):
        # A shared student means these two exams cannot happen together.
        if set(subjects[first]) & set(subjects[second]):
            graph[first].append(second)
            graph[second].append(first)
    return graph


def order_by_degree(graph):
    
    return sorted(graph, key=lambda subject: len(graph[subject]), reverse=True)


def greedy_coloring(graph, order):
   
    colors = {}
    steps = []
    for subject in order:
        used = {colors[neighbour] for neighbour in graph[subject] if neighbour in colors}
        color = 0
        while color in used:
            color += 1
        colors[subject] = color
        steps.append({
            "subject": subject,
            "neighbours": graph[subject],
            "used": sorted(used),
            "color": color,
        })
    return colors, steps


def build_timetable(colors):
    
    slots = {}
    for subject, color in colors.items():
        slots.setdefault(color, []).append(subject)
    return [{"slot": color + 1, "subjects": slots[color]} for color in sorted(slots)]


def list_conflicts(graph, subjects):
    
    conflicts = []
    for first, second in combinations(graph, 2):
        if second in graph[first]:
            shared = [student for student in subjects[first] if student in subjects[second]]
            conflicts.append({"subjects": [first, second], "students": shared})
    return conflicts


def generate_timetable(subjects):
    
    graph = build_conflict_graph(subjects)
    order = order_by_degree(graph)
    colors, steps = greedy_coloring(graph, order)
    timetable = build_timetable(colors)
    return {
        "subjects": list(graph),
        "order": [{"subject": subject, "degree": len(graph[subject])} for subject in order],
        "steps": steps,
        "timetable": timetable,
        "total_slots": len(timetable),
        "conflicts": list_conflicts(graph, subjects),
    }
