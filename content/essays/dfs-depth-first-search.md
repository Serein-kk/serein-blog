---
title: 深度优先搜索（DFS）：一条路走到黑
date: 2026-09-08
tags: [算法, 搜索, 图解]
summary: DFS 的核心只有一句话——能往前走就往前走，走不动了再退回来。这篇用一棵树把「递归怎么写」和「为什么需要一个 visited 数组」讲清楚。
---

刚开始学搜索的时候，我总觉得 DFS 很玄。看别人的代码十几行就写完了，自己写就不知道递归的边界在哪、什么时候该回退。后来发现是我把它想复杂了。

## 一句话版本

> 能往前走就往前走，走不动了就退回来一步，看看还有没有别的路。

这就是"深度优先"四个字的全部含义。它不聪明，也不保证找到最短的路，但它**一定能把所有可能走的路都走一遍**。

## 用一棵树看清楚

下面这棵树，DFS 从 A 出发，访问顺序是这样的：

![DFS 先序遍历顺序示意](images/dfs-tree.svg)

注意看数字的顺序：**A → B → 一路向下走到 C，C 走不通了退回 B，再走 D，D 走到 H，H 走不动了才退回 A，然后才轮到 E。**

这就是"一条路走到黑"。相比之下，广度优先搜索（BFS）会先把 A 的所有直接邻居访问完再往下走一层。

## 递归版本

树的 DFS 只有一个要点：**访问自己，然后对每个孩子递归**。

```javascript
function dfs(node, visited = new Set()) {
  if (!node || visited.has(node)) return;
  visited.add(node);

  console.log(node.value); // 处理当前节点

  for (const child of node.children) {
    dfs(child, visited);
  }
}
```

三行代码，但每一行都不能少：

1. `if (!node) return` —— 走到空节点就退回来，这是递归的出口
2. `visited.add(node)` —— **标记已经来过**，否则有环的图会无限递归
3. `for` 循环 —— 尝试所有还没试过的方向

## visited 数组到底防的是什么

树是没有环的，所以理论上不加 `visited` 也能跑。但一旦换成图，事情就不一样了：

```text
A —— B
|    |
D —— C
```

这个图里 A 和 C 是连通的。如果不记录访问过的节点：

```javascript
// ❌ 有环的图上会栈溢出
function dfs(node) {
  console.log(node.value);
  for (const next of node.neighbors) {
    dfs(next); // A → B → C → A → B → C → …
  }
}
```

它会一直在 `A → B → C → A` 这个圈里转，直到报 `RangeError: Maximum call stack size exceeded`。

> [!IMPORTANT]
> **凡是"图"上的搜索，进来第一件事就是标记已访问。** 标记的时机有两种写法，效果差别很大：
>
> - 进入节点时标记（上面那种）：同一个节点只会被压入一次，效率高
> - 出节点时标记：同一个节点可能被重复访问，一般只在需要"枚举所有路径"时才这么写

## 迷宫里的 DFS

把树换成迷宫，逻辑一模一样，只是"孩子"变成了"上下左右四个方向"：

```javascript
const DIRS = [
  [0, 1],  // 下
  [0, -1], // 上
  [1, 0],  // 右
  [-1, 0], // 左
];

function solveMaze(maze, start, end) {
  const rows = maze.length;
  const cols = maze[0].length;
  const visited = Array.from({ length: rows }, () => new Array(cols).fill(false));
  const path = [];

  function dfs(r, c) {
    // 越界、撞墙、走过 —— 三种情况都直接回退
    if (r < 0 || r >= rows || c < 0 || c >= cols) return false;
    if (maze[r][c] === 1) return false;
    if (visited[r][c]) return false;

    visited[r][c] = true;
    path.push([r, c]);

    if (r === end[0] && c === end[1]) return true; // 到终点了

    for (const [dr, dc] of DIRS) {
      if (dfs(r + dr, c + dc)) return true;
    }

    path.pop(); // 四个方向都走不通：退回去，把自己从路径里删掉
    return false;
  }

  return dfs(start[0], start[1]) ? path : null;
}
```

最后那个 `path.pop()` 是 DFS 最精髓的一步，叫**回溯**。

它不是"放弃这个格子"，而是"这条路从这里开始走不通，所以我不该把它算进最终路径里"。少了这一句，`path` 里会堆满所有被访问过的格子，而不是真正的那条通路。

## 递归还是栈

递归写起来短，但深度太大会爆栈（JavaScript 大概一万层左右）。想避免的话可以自己用数组当栈：

```javascript
function dfsIterative(start) {
  const stack = [start];
  const visited = new Set();

  while (stack.length) {
    const node = stack.pop(); // 注意是 pop，后进先出

    if (visited.has(node)) continue;
    visited.add(node);

    console.log(node.value);

    for (const next of node.children) {
      if (!visited.has(next)) stack.push(next);
    }
  }
}
```

> [!TIP]
> 这里唯一容易记混的是：**DFS 用栈（`pop`），BFS 用队列（`shift`）**。把它们换成对方，你就得到了另一个算法。

## 什么时候该用它

| 适合 | 不适合 |
| :--- | :--- |
| 判断两个点是否连通 | 找最短路径（那是 BFS 的活） |
| 枚举所有可能（全排列、子集、棋盘） | 图特别深的时候（可能爆栈） |
| 拓扑排序、找环 | 目标离起点很近的时候 |
| 树上的各种遍历 | —— |

## 一句话记住

DFS 不关心"哪条路更近"，它只关心"**有没有路**"。所以它愿意为了一个方向走到天涯海角，才回头看一眼别的选择。

写 DFS 时只需要反复问自己三个问题：

1. **什么时候停？** —— 边界条件
2. **怎么标记来过？** —— `visited`
3. **退回去的时候要撤销什么？** —— 回溯

这三个问题答清楚了，代码是自然流出来的。
