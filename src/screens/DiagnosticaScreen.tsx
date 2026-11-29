import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function DiagnosticScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Diagnóstico inicial</Text>
      <Text style={styles.subtitle}>
        Aquí comenzará tu evaluación de 15 preguntas.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B1120',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: 'bold',
  },
  subtitle: {
    color: '#B8C6DA',
    marginTop: 12,
    textAlign: 'center',
  },
});